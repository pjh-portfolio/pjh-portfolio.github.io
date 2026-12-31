/*
  작품 데이터
  ------------------------------------------------------------
  새 작품을 추가하는 방법
  1. images 폴더에 썸네일 이미지를 넣습니다. (예: images/new-work.webp)
  2. 기존 상세 페이지(예: laftel.html)를 복사해서 새 이름으로 저장하고
     맨 위 <body data-project="..."> 값과 제목·영상 주소를 바꿉니다.
  3. 아래 목록에 { ... } 한 덩어리를 복사해서 추가하고 값을 바꿉니다.
     목록 순서가 곧 메인 페이지(ALL)에 표시되는 순서입니다.

  category 값은 아래 네 가지 중 하나만 사용하세요.
  "3d" / "animation" / "motion-graphics" / "digital-compositing"
  (ALL은 자동으로 전체 작품을 보여 줍니다.)

  introImages (선택): 인트로에서 홀로그램으로 모이는 이미지에 썸네일과 함께 섞어 쓸
  렌더·와이어프레임·작업 과정 이미지입니다. 없으면 썸네일만 나옵니다.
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
    category: "animation",
    type: "AI Animated Short Film",
    thumbnail: "images/catch-ball.webp",
    page: "catch-ball.html",
    youtube: "https://youtu.be/d2eAUyXFd4w",
    embed: "https://www.youtube.com/embed/d2eAUyXFd4w"
  },
  {
    id: "laftel",
    title: "라프텔",
    titleKo: "",
    category: "motion-graphics",
    type: "2D Motion Graphics",
    thumbnail: "images/laftel.webp",
    page: "laftel.html",
    youtube: "https://www.youtube.com/watch?v=lR5eiYfQCTc",
    embed: "https://www.youtube.com/embed/lR5eiYfQCTc"
  },
  {
    id: "isekai-hero",
    title: "이세계 용사",
    titleKo: "",
    category: "motion-graphics",
    type: "2D Motion Graphics",
    thumbnail: "images/isekai-hero.webp",
    page: "isekai-hero.html",
    youtube: "https://www.youtube.com/watch?v=265mwuweqEU",
    embed: "https://www.youtube.com/embed/265mwuweqEU"
  },
  {
    // 이미지 작품이라 영상 링크가 없습니다
    id: "disco-girl",
    title: "DISCO GIRL",
    titleKo: "",
    category: "digital-compositing",
    type: "3D Digital Compositing",
    thumbnail: "images/disco-girl-final.webp",
    introImages: ["images/disco-girl-character.webp", "images/disco-girl-nuke.webp"],
    page: "disco-girl.html",
    youtube: "",
    embed: ""
  },
  {
    id: "vector",
    title: "VECTOR",
    titleKo: "",
    category: "animation",
    type: "Game Trailer Animation",
    thumbnail: "images/vector-thumbnail.webp",
    introImages: ["images/vector-character-sheet.webp"],
    page: "vector.html",
    youtube: "https://www.youtube.com/watch?v=byYW5ROLdJU",
    embed: "https://www.youtube.com/embed/byYW5ROLdJU"
  },
  {
    // 이미지 작품이라 영상 링크가 없습니다
    id: "aether",
    title: "AETHER",
    titleKo: "에테르",
    category: "3d",
    type: "3D Hard Surface Modeling",
    thumbnail: "images/aether-main.webp?v=20261223",
    introImages: ["images/aether-wireframe.webp", "images/aether-detail-02.webp", "images/aether-rear.webp"],
    page: "aether.html",
    youtube: "",
    embed: ""
  },
  {
    id: "lady-justice",
    title: "LADY JUSTICE",
    titleKo: "",
    category: "3d",
    type: "3D Character Modeling",
    thumbnail: "images/lady-justice-thumbnail.webp",
    page: "lady-justice.html",
    youtube: "https://youtu.be/FlNYOYqGDiA",
    embed: "https://www.youtube.com/embed/FlNYOYqGDiA"
  },
  {
    // 대학교 1학년 작품 — 최근 작품 뒤에 배치 (이미지 작품이라 영상 링크 없음)
    id: "chainsaw-man",
    title: "CHAINSAW MAN",
    titleKo: "",
    category: "3d",
    type: "3D Character Modeling",
    thumbnail: "images/chainsaw-man-thumbnail.webp",
    page: "chainsaw-man.html",
    youtube: "",
    embed: ""
  },
  {
    // 대학교 1학년 작품
    id: "ball-rig",
    title: "Ball Rig Animation",
    titleKo: "",
    category: "3d",
    type: "3D Animation",
    thumbnail: "images/ball-rig-thumbnail.webp",
    page: "ball-rig.html",
    youtube: "https://youtu.be/0B8wfTYe47s",
    embed: "https://www.youtube.com/embed/0B8wfTYe47s"
  },
  {
    // 대학교 1학년 작품
    id: "pendulum-rig",
    title: "Pendulum Rig Animation",
    titleKo: "",
    category: "3d",
    type: "3D Animation",
    thumbnail: "images/pendulum-rig-thumbnail.webp",
    page: "pendulum-rig.html",
    youtube: "https://youtu.be/3jPzaPsefBc",
    embed: "https://www.youtube.com/embed/3jPzaPsefBc"
  },
  {
    id: "home-run-ball",
    title: "홈런볼",
    titleKo: "",
    category: "motion-graphics",
    type: "2D Motion Graphics",
    thumbnail: "images/home-run-ball-thumbnail.webp",
    page: "home-run-ball.html",
    youtube: "https://www.youtube.com/watch?v=LZJeOLjqfaM",
    embed: "https://www.youtube.com/embed/LZJeOLjqfaM"
  }
];

const CATEGORIES = [
  { id: "all", label: "ALL" },
  { id: "3d", label: "3D" },
  { id: "animation", label: "ANIMATION" },
  { id: "motion-graphics", label: "MOTION GRAPHICS" },
  { id: "digital-compositing", label: "DIGITAL COMPOSITING" }
];
