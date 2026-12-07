# Unity to Verse8

Unity WebGL 빌드를 Vite 프로젝트로 자동 변환하여 Verse8에서 기존 게임 로직과 에셋을 유지한 채 실행하기 위한 도구입니다.

## Features
- Brotli / Gzip 압축 해제
- 화면 비율 유지 및 반응형 스케일
- SHA-256 리소스 무결성 검사
- GitHub 파일 용량 제한 경고

## Usage
1. Node.js 22 LTS 설치
2. Unity WebGL Default 템플릿으로 빌드 (Decompression Fallback OFF)
3. 빌드 폴더를 `Convert.cmd`에 드래그 앤 드롭
4. 생성된 `<원본폴더>_Verse8` 폴더에서 `npm install`, `npm run dev` 실행
5. 변환 결과를 GitHub에 업로드하고 Verse8에서 연결 및 실행

빌드 명령: `npm run build` / 출력: `dist`

25 MiB 초과 파일은 GitHub Desktop 또는 Git으로 업로드하세요. 기존 출력 폴더는 덮어쓰지 않습니다.

## Environment
Unity 2022.3.62f2 · Windows · Node.js · Vite

## Roadmap
- [x] v0.1 — WebGL 자동 변환
- [ ] v0.2 — GitHub 업로드 자동화
- [ ] v0.3 — Unity Editor Extension
- [ ] v0.4 — Verse8 SDK 연동
- [ ] v1.0 — 통합 배포 파이프라인

## Status
Bloom 원본 빌드로 변환 및 리소스 무결성 검사를 완료했습니다. 기존 게임의 Verse8 실행은 확인했지만 자동 변환본의 실제 브라우저 실행, Publish, 모바일 및 저장 기능은 추가 검증이 필요합니다. 커스텀 템플릿 및 Decompression Fallback은 지원하지 않습니다. GitHub 업로드와 Verse8 배포는 수동입니다.
