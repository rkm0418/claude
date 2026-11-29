// 아이콘 경로: 디자인 키트(선 두께 1.8, 24x24)에서 가져옴
const PATHS = {
  "book": "<path d=\"M3 5h7a2 2 0 0 1 2 2v14a3 3 0 0 0-3-3H3zM21 5h-7a2 2 0 0 0-2 2v14a3 3 0 0 1 3-3h6z\"/>",
  "calendar": "<rect x=\"3\" y=\"5\" width=\"18\" height=\"16\" rx=\"2\"/><path d=\"M7 3v4M17 3v4M3 10h18M7 14h2M12 14h2M7 18h2\"/>",
  "question": "<path d=\"M21 11a9 9 0 0 1-9 9H4l1.5-4A9 9 0 1 1 21 11Z\"/><path d=\"M9 9a3 3 0 1 1 3 3v2M12 17h.01\"/>",
  "list": "<rect x=\"4\" y=\"3\" width=\"16\" height=\"18\" rx=\"2\"/><path d=\"M8 8h8M8 12h8M8 16h5\"/>",
  "person": "<circle cx=\"12\" cy=\"7\" r=\"4\"/><path d=\"M4 21v-2a8 8 0 0 1 16 0v2\"/>",
  "inbox": "<path d=\"M4 4h16l2 10v6H2v-6zM2 14h6l2 3h4l2-3h6\"/>",
  "users": "<circle cx=\"9\" cy=\"7\" r=\"3\"/><path d=\"M2 21v-3a7 7 0 0 1 14 0v3M17 4a3 3 0 0 1 0 6M18 13a5 5 0 0 1 4 5v3\"/>",
  "logout": "<path d=\"M10 3H4v18h6M9 12h13m-5-5 5 5-5 5\"/>",
  "left": "<path d=\"m15 6-6 6 6 6\"/>",
  "right": "<path d=\"m9 6 6 6-6 6\"/>",
  "download": "<path d=\"M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4\"/>",
  "edit": "<path d=\"m3 17 14-14 4 4L7 21H3zM14 6l4 4\"/>",
  "trash": "<path d=\"M3 6h18M9 6V3h6v3m4 0-1 15H6L5 6M10 10v7M14 10v7\"/>",
  "photo": "<rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\"/><circle cx=\"8\" cy=\"8\" r=\"2\"/><path d=\"m3 17 5-5 4 4 4-5 5 6\"/>",
  "pdf": "<path d=\"M5 3h10l4 4v14H5zM15 3v5h4M8 13h8M8 17h5\"/>",
  "check": "<path d=\"m5 12 5 5L20 7\"/>",
  "rotate": "<path d=\"M4 12a8 8 0 1 1 3 6M4 5v7h7\"/>",
  "undo": "<path d=\"m9 4-6 6 6 6M3 10h11a7 7 0 0 1 7 7v2\"/>",
  "pen": "<path d=\"m3 21 3-8L18 1l5 5-12 12zM6 13l5 5\"/>",
  "highlight": "<path d=\"m5 14 10-11 6 6-10 11zM5 14l-3 7 7-3\"/>",
  "text": "<path d=\"M4 5h16M12 5v15M8 20h8\"/>",
  "erase": "<path d=\"m3 12 10-10 9 9-10 10H7zM8 7l10 10M11 21h11\"/>",
  "close": "<path d=\"m5 5 14 14M19 5 5 19\"/>",
  "alert": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 7v6M12 17h.01\"/>",
  "bell": "<path d=\"M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M9 21h6\"/>"
} as const

export type IconName = keyof typeof PATHS

export default function Icon({ name }: { name: IconName }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: PATHS[name] }} />
}
