'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const os = require('os')
const crypto = require('crypto')
const { installForLaunch, STATE_FILE } = require('../app/assets/js/aurorabundle')
const ModLock = require('../app/assets/js/modlock')
const sha = b => crypto.createHash('sha512').update(b).digest('hex')

function fixture(t) {
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'aurora-normal-'))
    t.after(() => fs.rmSync(temp, { recursive: true, force: true }))
    const gameDir = path.join(temp, 'normal/instances/barkan')
    const bundleDir = path.join(temp, 'bundle')
    fs.mkdirSync(bundleDir, { recursive: true })
    const f = { temp, gameDir, bundleDir, minecraftVersion: '1.21.11' }
    f.bundle = (version = '1') => {
        const bytes = Buffer.from('reviewed executable ' + version), source = Buffer.from('editable source ' + version)
        const m = { schemaVersion: 1, id: 'barkan_aurora', protocol: 1, minecraft: '1.21.11', version,
            fileName: `barkan-aurora-client-${version}.jar`, size: bytes.length, sha512: sha(bytes),
            sourceArchive: 'barkan-aurora-client-sources.zip', sourceSize: source.length, sourceSha512: sha(source) }
        fs.writeFileSync(path.join(bundleDir, m.fileName), bytes)
        fs.writeFileSync(path.join(bundleDir, m.sourceArchive), source)
        fs.writeFileSync(path.join(bundleDir, 'manifest.json'), JSON.stringify(m))
        return m
    }
    f.manifest = f.bundle()
    return f
}

test('normal profile installs the verified bundle and preserves unrelated mods', t => {
    const f = fixture(t)
    fs.mkdirSync(path.join(f.gameDir, 'mods'), { recursive: true })
    const other = path.join(f.gameDir, 'mods', 'user-owned.jar')
    fs.writeFileSync(other, 'user mod')
    const result = installForLaunch(f)
    assert.equal(sha(fs.readFileSync(result.file)), f.manifest.sha512)
    assert.equal(fs.readFileSync(other, 'utf8'), 'user mod')
    assert.equal(result.backup, null)
})

test('Minecraft versions outside 1.21.11 never install', t => {
    const f = fixture(t)
    for (const minecraftVersion of ['26.3', '1.21.10', undefined]) {
        assert.throws(() => installForLaunch({ ...f, minecraftVersion }), /1.21.11/)
    }
    assert.equal(fs.existsSync(f.gameDir), false)
})

test('rejects a corrupt executable before any installation', t => {
    const f = fixture(t)
    fs.appendFileSync(path.join(f.bundleDir, f.manifest.fileName), 'changed')
    assert.throws(() => installForLaunch(f), /해시/)
    assert.equal(fs.existsSync(f.gameDir), false)
})

test('rejects corrupt editable source before any installation', t => {
    const f = fixture(t)
    fs.appendFileSync(path.join(f.bundleDir, f.manifest.sourceArchive), 'changed')
    assert.throws(() => installForLaunch(f), /해시/)
    assert.equal(fs.existsSync(f.gameDir), false)
})

test('updates only its owned exact previous version, retaining backup and other mods', t => {
    const f = fixture(t), first = installForLaunch(f)
    const other = path.join(f.gameDir, 'mods', 'another.jar')
    fs.writeFileSync(other, 'unchanged')
    f.bundle('2')
    const next = installForLaunch(f)
    assert.equal(fs.existsSync(first.file), false)
    assert.equal(sha(fs.readFileSync(path.join(next.backup, path.basename(first.file)))), first.sha512)
    assert.ok(fs.existsSync(path.join(next.backup, STATE_FILE)))
    assert.equal(fs.readFileSync(other, 'utf8'), 'unchanged')
})

test('modified owned previous jar is preserved and blocks replacement', t => {
    const f = fixture(t), first = installForLaunch(f)
    fs.appendFileSync(first.file, 'user change')
    f.bundle('2')
    assert.throws(() => installForLaunch(f), /수정/)
    assert.match(fs.readFileSync(first.file, 'utf8'), /user change/)
    assert.equal(fs.existsSync(path.join(f.gameDir, 'mods', 'barkan-aurora-client-2.jar')), false)
})

test('unowned previous aurora jar is preserved', t => {
    const f = fixture(t)
    fs.mkdirSync(path.join(f.gameDir, 'mods'), { recursive: true })
    const foreign = path.join(f.gameDir, 'mods', 'barkan-aurora-client-custom.jar')
    fs.writeFileSync(foreign, 'user version')
    assert.throws(() => installForLaunch(f), /소유/)
    assert.equal(fs.readFileSync(foreign, 'utf8'), 'user version')
})

test('unchanged pin is idempotent and does not rewrite the executable', t => {
    const f = fixture(t), first = installForLaunch(f)
    const before = fs.statSync(first.file).mtimeMs
    const next = installForLaunch(f)
    assert.equal(next.status, 'installed')
    assert.equal(fs.statSync(first.file).mtimeMs, before)
    assert.equal(next.backup, null)
})

test('mods symlink cannot write outside the game profile', t => {
    const f = fixture(t), outside = path.join(f.temp, 'outside')
    fs.mkdirSync(outside); fs.mkdirSync(f.gameDir, { recursive: true })
    fs.symlinkSync(outside, path.join(f.gameDir, 'mods'))
    assert.throws(() => installForLaunch(f), /폴더 밖/)
    assert.deepEqual(fs.readdirSync(outside), [])
})

test('manifest traversal is rejected without filesystem writes', t => {
    const f = fixture(t)
    fs.writeFileSync(path.join(f.bundleDir, 'manifest.json'), JSON.stringify({ ...f.manifest, fileName: '../evil.jar' }))
    assert.throws(() => installForLaunch(f), /형식/)
    assert.equal(fs.existsSync(f.gameDir), false)
})

test('normal existing mods synchronization preserves the installed aurora pin', async t => {
    const f = fixture(t), first = installForLaunch(f), bytes = Buffer.from('remote pinned other mod')
    const other = { name: 'Other', url: 'https://modrinth.com/mod/other', slug: 'other', required: true,
        version: '1', fileName: 'other.jar', size: bytes.length, sha512: sha(bytes),
        downloadUrl: 'https://cdn.modrinth.com/other.jar' }
    fs.writeFileSync(path.join(f.gameDir, 'mods', other.fileName), bytes)
    const result = await ModLock.syncMods({ directory: f.gameDir, disabledUrls: [], lock: { mods: [other] },
        fetchImpl: () => { throw new Error('No download expected') } })
    assert.equal(result.ok, true)
    assert.equal(sha(fs.readFileSync(first.file)), first.sha512)
    assert.equal(installForLaunch(f).status, 'installed')
})

test('normal launch path and normal packaging include bundle without a dev environment gate', () => {
    const root = path.resolve(__dirname, '..')
    const main = fs.readFileSync(path.join(root, 'index.js'), 'utf8')
    const landing = fs.readFileSync(path.join(root, 'app/assets/js/scripts/landing.js'), 'utf8')
    assert.match(main, /aurorabundle.*installForLaunch/)
    assert.match(landing, /minecraftVersion: pb.vanillaManifest.id/)
    assert.doesNotMatch(landing, /BARKAN_AURORA_DEV/)
    const packaging = fs.readFileSync(path.join(root, 'electron-builder.yml'), 'utf8')
    assert.match(packaging, /files:\s*\n\s*- '\*\*\/\*'/)
    assert.match(packaging, /'app\/assets\/aurora\/\*\*'/)
    assert.doesNotMatch(packaging, /'!app\/assets\/aurora'/)
})
