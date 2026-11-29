import Icon, { type IconName } from './Icon'

export default function Empty({ title, icon = 'inbox' }: { title: string; icon?: IconName }) {
  return (
    <div className="empty">
      <Icon name={icon} />
      <h2>{title}</h2>
      <p>새 내용이 추가되면 이곳에 표시돼요.</p>
    </div>
  )
}
