import { render, screen } from '@testing-library/react'
import App from './App'

test('앱 제목을 보여준다', () => {
  render(<App />)
  expect(screen.getByText('국어 숙제 관리')).toBeInTheDocument()
})
