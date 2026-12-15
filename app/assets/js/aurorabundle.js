'use strict'

// Reviewed executable and editable sources travel inside the normal application.
// No remote manifest or download can change this pin.
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')

const DEFAULT_BUNDLE = path.resolve(__dirname, '../aurora')
const STATE_FILE = '.barkan-aurora-bundle.json'
const OWNER = 'kr.barkan.aurora.bundle'
const JAR = /^barkan-aurora-client-[a-z0-9._+-]+\.jar$/
const SHA = /^[0-9a-f]{128}$/
const digest = bytes => crypto.createHash('sha512').update(bytes).digest('hex')

function regular(file) {
    if (!fs.existsSync(file)) return false
    if (!fs.lstatSync(file).isFile()) throw new Error('오로라 파일 경로가 일반 파일이 아닙니다.')
    return true
}

function atomicWrite(file, bytes) {
    const temp = file + '.' + crypto.randomBytes(8).toString('hex') + '.part'
    try {
        fs.writeFileSync(temp, bytes, { flag: 'wx' })
        fs.renameSync(temp, file)
    } finally {
        fs.rmSync(temp, { force: true })
    }
}

function readBundle(bundleDir = DEFAULT_BUNDLE) {
    const manifest = JSON.parse(fs.readFileSync(path.join(bundleDir, 'manifest.json'), 'utf8'))
    if (manifest.schemaVersion !== 1 || manifest.id !== 'barkan_aurora' || manifest.protocol !== 1
        || manifest.minecraft !== '1.21.11' || !JAR.test(manifest.fileName)
        || !SHA.test(manifest.sha512) || !Number.isSafeInteger(manifest.size) || manifest.size <= 0
        || manifest.sourceArchive !== 'barkan-aurora-client-sources.zip'
        || !SHA.test(manifest.sourceSha512) || !Number.isSafeInteger(manifest.sourceSize) || manifest.sourceSize <= 0) {
        throw new Error('오로라 번들 형식이 올바르지 않습니다.')
    }
    const bytes = fs.readFileSync(path.join(bundleDir, manifest.fileName))
    const source = fs.readFileSync(path.join(bundleDir, manifest.sourceArchive))
    if (digest(bytes) !== manifest.sha512 || bytes.length !== manifest.size
        || digest(source) !== manifest.sourceSha512 || source.length !== manifest.sourceSize) {
        throw new Error('오로라 모드/전체 소스의 크기 또는 해시가 일치하지 않습니다.')
    }
    return { manifest, bytes }
}

function installForLaunch({ gameDir, minecraftVersion, bundleDir = DEFAULT_BUNDLE }) {
    if (minecraftVersion !== '1.21.11') throw new Error('오로라 모드는 Minecraft 1.21.11에서만 지원합니다.')
    if (typeof gameDir !== 'string' || !path.isAbsolute(gameDir)) throw new Error('게임 폴더가 올바르지 않습니다.')
    const { manifest, bytes } = readBundle(bundleDir)
    fs.mkdirSync(gameDir, { recursive: true })
    const game = fs.realpathSync(gameDir)
    const mods = path.join(game, 'mods')
    fs.mkdirSync(mods, { recursive: true })
    if (fs.realpathSync(mods) !== mods) throw new Error('오로라 모드 폴더가 게임 폴더 밖을 가리킵니다.')
    const stateFile = path.join(game, STATE_FILE)
    let previous = null
    if (regular(stateFile)) {
        previous = JSON.parse(fs.readFileSync(stateFile, 'utf8'))
        if (previous.owner !== OWNER || !JAR.test(previous.fileName) || !SHA.test(previous.sha512)) {
            throw new Error('오로라 설치 기록을 확인할 수 없습니다.')
        }
    }
    const target = path.join(mods, manifest.fileName)
    const targetExists = regular(target)
    const exact = targetExists && digest(fs.readFileSync(target)) === manifest.sha512
    // A matching name alone never establishes ownership. Keep modified/user jars.
    let old = null
    if (previous) {
        const file = path.join(mods, previous.fileName)
        if (regular(file)) {
            const sha512 = digest(fs.readFileSync(file))
            if (sha512 !== previous.sha512) throw new Error('기존 오로라 파일이 수정되어 보존했습니다.')
            old = file
        }
    }
    for (const name of fs.readdirSync(mods)) {
        if (/^barkan-aurora.*\.jar$/i.test(name) && path.join(mods, name) !== old
            && !(path.join(mods, name) === target && exact)) {
            throw new Error('소유 여부를 확인할 수 없는 오로라 모드가 있어 보존했습니다: ' + name)
        }
    }
    if (targetExists && !exact && old !== target) throw new Error('기존 파일을 확인할 수 없어 보존했습니다.')
    let backup = null
    if (old && (!exact || old !== target)) {
        const backups = path.join(game, '.barkan-aurora-backups')
        fs.mkdirSync(backups, { recursive: true })
        if (fs.realpathSync(backups) !== backups) throw new Error('오로라 백업 경로가 올바르지 않습니다.')
        backup = path.join(backups, Date.now() + '-' + crypto.randomBytes(4).toString('hex'))
        fs.mkdirSync(backup)
        fs.copyFileSync(old, path.join(backup, path.basename(old)), fs.constants.COPYFILE_EXCL)
        fs.copyFileSync(stateFile, path.join(backup, STATE_FILE), fs.constants.COPYFILE_EXCL)
    }
    const state = { owner: OWNER, fileName: manifest.fileName, version: manifest.version,
        sha512: manifest.sha512, size: manifest.size, minecraft: manifest.minecraft }
    if (!exact) atomicWrite(target, bytes)
    // Commit ownership before removing an old version; failed writes preserve it.
    atomicWrite(stateFile, JSON.stringify(state, null, 2) + '\n')
    if (old && old !== target) fs.unlinkSync(old)
    return { status: exact ? 'installed' : 'updated', file: target, sha512: manifest.sha512,
        version: manifest.version, backup }
}

module.exports = { installForLaunch, readBundle, STATE_FILE }
