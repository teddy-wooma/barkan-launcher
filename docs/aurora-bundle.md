# 일반 전용 클라 오로라 번들

Minecraft 1.21.11용 모드를 `app/assets/aurora/`에 해시 manifest, 원본 고지,
전체 편집 가능 소스와 함께 넣는다. 모드 안에도 같은 소스 ZIP이 포함된다.
서버 레포의 `ops/aurora/package_launcher_dev.py`가 이 일반 번들을 생성한다.

일반 `syncMods`가 끝나면 `aurorabundle.installForLaunch()`가 모드와 소스의 크기 및
SHA512, 지원 Minecraft 버전을 확인하고 게임의 `mods/`에 설치한다.
`BARKAN_AURORA_DEV`는 필요하지 않다. 서버가 유효한 오로라 상태를 보내기 전까지
클라는 OFF이며, 다른/미지원 서버에서도 기본 OFF다.

이전 버전은 `.barkan-aurora-bundle.json` 소유 기록과 실제 해시가 일치할 때만
`.barkan-aurora-backups/`에 백업하고 교체한다. 다른 모드, 수정된 이전 파일,
소유 불명 오로라 JAR은 삭제하지 않는다. 기존 모드 동기화는 번들을 보존한다.

설치가 어떤 이유로든 실패하면(지원하지 않는 버전, 해시 불일치, 소유 불명 파일 등)
그 사실만 모드 동기화 로그에 `failed : 바르칸 오로라 하늘 (사유)`로 남기고 게임은 그대로 켠다.
오로라는 보기 전용이라, 모드가 없으면 서버가 예전 커튼 오로라를 보여 준다.

`fabric.mod.json`은 GPL-3.0-only 코드와 CC-BY-NC-SA-4.0 아트를 함께 나열한다.
서로 다른 파일에 적용되는 라이선스이며, 전체 파일에 대한 선택적 이중 라이선스가
아니다. 정확한 경로·원본 아틀라스 SHA256·출처·크레딧은
`aurora-notices/BARKAN-LICENSE-MAP.md`와 번들 manifest에 기록된다.

일반 electron-builder 패키지에 번들이 포함된다. 2026-12-02에는 공개 배포 없이
로컬 `--dir --mac --arm64 --publish never` 빌드로 실제 app.asar 포함 여부를 검증했다.
현재 설치된 `/Applications/Barkan Launcher.app`의 app.asar는 수정하지 않았다.
사용자 시험용 모드는 일반 로컬 게임 프로필에 설치했다. 이미 켠 게임은 새 모드를
읽지 않으므로 사용자가 한 번 다시 실행해야 한다. 게임/런처를 자동 시작·종료하지 않는다.
