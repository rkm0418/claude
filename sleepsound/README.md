# 얕은잠 알람

설정한 시간대 안에서 **얕은 잠일 때** 알람을 울려 아침 피로를 줄이는 앱입니다. (폰/태블릿)
홈에는 달이 떠 있고, 달을 누르면 달이 투명해지면서 기상 시간 설정이 나타납니다.

## 알람 방식
- **스마트 알람(기본):** 오전/오후와 시(예: 오전 7시)를 고르면(시 휠은 12 다음에 1로 끝없이 돕니다) 그 시간대(07:00~08:00) 안에서 소리와 움직임으로 얕은 잠을 분석해 가장 먼저 감지된 순간에 깨웁니다. 못 찾으면 시간대가 끝나는 정각(08:00)에 울립니다.
- **일반 알람:** 스마트를 끄면 04:00~12:00를 10분 단위로 원하는 만큼 켤 수 있습니다(여러 개 가능).
- **반복 요일:** 월~일을 골라 반복합니다. 고르지 않으면 다음 한 번만 울립니다.
- **수면 방지:** 켜면 알람이 울릴 때마다 영문·숫자·특수문자가 섞인 무작위 10자리 코드가 나오고, 똑같이 입력해야 알람이 꺼집니다(대소문자 구분, 0/O·1/l/I처럼 헷갈리는 글자는 제외). 다시 울릴 때마다 새 코드가 만들어집니다.
- **10분 간격으로 다시 울리기:** 켜면 알람을 끈 뒤 10분마다 정한 횟수(1~5회)만큼 다시 울립니다. 대기 화면에서 달을 길게 누르면 그만둡니다.
- **알람 소리:** 기기 파일에서 여러 개 추가해 하나로 고정하거나 고른 것 중 랜덤으로 씁니다.

## 실행 방법
화면을 꺼 두고 쓰는 앱이라 **개발 빌드**가 필요합니다(Expo Go에서는 화면이 꺼지면 측정이 멈춥니다).
```
cd sleepsound && npm install
npx expo prebuild
npx expo run:android      # iOS는 Mac에서 npx expo run:ios
```
화면만 켜 둔 채 가볍게 보려면 `npx expo start` 후 Expo Go로 QR을 스캔하세요(알람 설정 화면 확인용).

## APK 만들기
화면을 꺼도 측정되는 실제 앱은 APK로 설치해서 씁니다(Expo Go는 화면이 꺼지면 측정이 멈춥니다).

**방법 A. Expo 클라우드 빌드 (설치 없이, 계정만 있으면 됨)**
```
cd sleepsound && npm install
npx eas-cli login
npx eas-cli build -p android --profile preview
```
끝나면 터미널에 APK 다운로드 주소가 나옵니다. 폰에서 열어 설치하세요.

**방법 B. 내 컴퓨터에서 직접 빌드** (JDK 17, Android SDK가 있어야 함)
```
cd sleepsound && npm install
npx expo prebuild --platform android
cd android && ./gradlew assembleRelease
```
결과: `android/app/build/outputs/apk/release/app-release.apk`

설치 전에 `app.json`의 `android.package`(지금은 `com.example.sleepsound`)를 내 앱 이름으로 바꿔 두면 좋습니다. 설치 뒤 처음 켤 때 마이크와 알림 권한을 허용해 주세요.

## 분석 방식
- 스마트 알람은 시간대 시작 15분 전부터 마이크 소리와 가속도 센서(침대 움직임)를 1초마다 확인합니다. 그 전에는 꺼져 있습니다.
- 최근 2분 안에 뒤척임이 있거나 소리로 뒤척임이 잡히면 얕은 잠으로 보고 알람을 울립니다. 알람 소리는 30초에 걸쳐 서서히 커집니다.
- 기기를 매트리스 위에 두면 움직임 센서가 잘 동작합니다. 협탁 위면 소리만 사용합니다.

## 한계
- 소리·움직임 기반 추정이라 뇌파 기반 검사와 같지 않습니다.
- 앱이 종료되면 스마트 감지는 멈추고, 이때는 OS 백업 알림만 울립니다(기기 기본 알림음, 문자 입력 없음).
- OS 백업 알림은 가까운 것부터 최대 50개까지 예약합니다. 반복 알람은 앱을 며칠에 한 번은 열어 주세요.
- 소리는 저장·전송하지 않습니다.

## 테스트
```
node --experimental-strip-types scripts/test-analysis.ts
node --experimental-strip-types scripts/test-schedule.ts
node --experimental-strip-types --import ./scripts/register.mjs scripts/test-presets.ts
```
