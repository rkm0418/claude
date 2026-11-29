// 테스트 전용: 화면 컴포넌트를 이름만 보여주는 대역으로 바꾼다.
export const stub = (name: string) => ({ default: () => <p>{name} 화면</p> })
