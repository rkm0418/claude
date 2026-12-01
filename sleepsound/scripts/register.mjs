// 테스트 전용: './schedule'처럼 확장자 없는 import를 .ts 파일로 찾게 한다(앱 번들러는 원래 찾아 준다).
import { register } from 'node:module';
register('./resolve-ts.mjs', import.meta.url);
