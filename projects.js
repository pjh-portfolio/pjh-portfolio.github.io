/*
  작품 데이터
  ------------------------------------------------------------
  새 작품을 추가하는 방법
  1. images 폴더에 썸네일 이미지를 넣습니다. (예: images/new-work.webp)
  2. 기존 상세 페이지(예: odysseus.html)를 복사해서 새 이름으로 저장하고 내용을 바꿉니다.
  3. 아래 목록에 { ... } 한 덩어리를 복사해서 추가하고 값을 바꿉니다.

  category 값은 아래 다섯 가지 중 하나만 사용하세요.
  "3d" / "ai" / "motion-graphics" / "digital-compositing"
  (ALL은 자동으로 전체 작품을 보여 줍니다.)
*/

const PROJECTS = [
  {
    id: "odysseus",
    title: "ODYSSEUS",
    titleKo: "오디세우스",
    category: "3d",
    type: "3D Character Modeling",
    thumbnail: "images/odysseus.webp",
    page: "odysseus.html",
    youtube: "https://www.youtube.com/watch?v=DMxr9VNZr1o&feature=youtu.be",
    embed: "https://www.youtube.com/embed/DMxr9VNZr1o"
  },
  {
    id: "catch-ball",
    title: "Catch ball",
    titleKo: "캐치볼",
    category: "ai",
    type: "AI Animated Short Film",
    thumbnail: "images/catch-ball.webp",
    page: "catch-ball.html",
    youtube: "https://youtu.be/d2eAUyXFd4w",
    embed: "https://www.youtube.com/embed/d2eAUyXFd4w"
  }
];

const CATEGORIES = [
  { id: "all", label: "ALL" },
  { id: "3d", label: "3D" },
  { id: "ai", label: "AI" },
  { id: "motion-graphics", label: "MOTION GRAPHICS" },
  { id: "digital-compositing", label: "DIGITAL COMPOSITING" }
];
