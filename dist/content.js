// Prototype fixtures: every author and post below is demonstration content.
// No engagement, current service status, or media availability is implied.
export const demoPosts = [
  {
    id: 'demo-rain-platform',
    author: '示範車迷・阿朗',
    area: '元朗',
    category: '攝影交流',
    title: '落雨等車，你會影低邊個畫面？',
    body: '雨傘、地面倒影、車窗水點，沿線日常都有好多細節。今期想同大家傾吓「雨中月台」：你會揀遠景，定係留意一個小角落？分享作品時記得寫埋拍攝日期同位置。',
    tags: ['雨中月台', '攝影心得', '沿線日常'],
    createdAtLabel: '示範內容',
    likes: 0,
    comments: [],
  },
  {
    id: 'demo-neighbourhood',
    author: '示範車迷・小晴',
    area: '天水圍',
    category: '沿線生活',
    title: '你屋企附近嗰個站，有咩值得記低？',
    body: '車站附近可能有間熟悉嘅小店、一條放學會行嘅路，或者一個影車好靚嘅角度。揀一個你有感情嘅地方，用幾句說話介紹畀其他輕鐵友。',
    tags: ['我附近個站', '街坊故事', '天水圍'],
    createdAtLabel: '示範內容',
    likes: 0,
    comments: [],
  },
  {
    id: 'demo-old-photos',
    author: '示範車迷・阿健',
    area: '屯門',
    category: '輕鐵文化',
    title: '搵返舊相，一齊認吓當年嘅街景',
    body: '沿線今昔唔一定只睇車身，背後嘅招牌、屋邨同月台細節都可以有故事。如果你有自己影嘅舊相，歡迎附上大約年份；未肯定嘅資料可以寫「待確認」，一齊慢慢補齊。',
    tags: ['沿線今昔', '舊相故事', '資料整理'],
    createdAtLabel: '示範內容',
    likes: 0,
    comments: [],
  },
  {
    id: 'demo-spotting-notes',
    author: '示範車迷・阿悠',
    area: '全線',
    category: '車迷見聞',
    title: '你通常點樣記低一日嘅輕鐵見聞？',
    body: '有人鍾意記車輛編號，有人會按路線整理相簿。想聽吓大家嘅方法：時間、地點、方向，同埋一張相，邊樣對你最有用？目擊紀錄記得寫清楚係幾時見到。',
    tags: ['乘搭筆記', '目擊紀錄', '車迷心得'],
    createdAtLabel: '示範內容',
    likes: 0,
    comments: [],
  },
  {
    id: 'demo-first-collection',
    author: '示範車迷・小欣',
    area: '全線',
    category: '收藏交流',
    title: '如果整一本輕鐵相簿，你會點分類？',
    body: '按車輛、按車站，定係按春夏秋冬？我哋想整理一個容易搵返回憶嘅收藏方式。新車迷都歡迎分享，你鍾意嘅一張相就係好起點。',
    tags: ['我的收藏', '車輛圖鑑', '新手都歡迎'],
    createdAtLabel: '示範內容',
    likes: 0,
    comments: [],
  },
  {
    id: 'demo-quiz-chat',
    author: '示範車迷・阿晞',
    area: '全線',
    category: '知識交流',
    title: '10 題挑戰，你最想答邊類題目？',
    body: '認車、認站、路線，定係沿線歷史？答完可以分享分數同新學到嘅知識。每局隨機10題，全啱先獲得1塊拼圖碎片。你最想儲邊款輕鐵拼圖？',
    tags: ['忠誠度測試', '隨機挑戰', '一齊學'],
    createdAtLabel: '示範內容',
    likes: 0,
    comments: [],
  },
  {
    id: 'demo-first-ride',
    author: '示範車迷・小希',
    area: '全線',
    category: '新手發問',
    title: '初次留意輕鐵，你會由邊度開始睇？',
    body: '可以由自己常搭嘅路線開始，留意站名、方向同車身細節。你有冇一個簡單方法，想介紹畀剛加入嘅輕鐵友？有用嘅官方資料連結都歡迎一齊分享。',
    tags: ['新手發問', '輕鐵入門', '同路人'],
    createdAtLabel: '示範內容',
    likes: 0,
    comments: [],
  },
];

export const photoThemes = [
  {
    id: 'rain-platform',
    title: '雨中月台',
    subtitle: '雨傘、倒影，同等緊車嘅日常。',
    area: '全線',
    tags: ['雨天', '月台', '沿線生活'],
  },
  {
    id: 'after-work',
    title: '放工時分',
    subtitle: '黃昏車窗外，熟悉嘅新界西。',
    area: '屯門・元朗・天水圍',
    tags: ['黃昏', '車窗', '回家路上'],
  },
  {
    id: 'then-and-now',
    title: '沿線今昔',
    subtitle: '同一個地方，唔同年月嘅故事。',
    area: '全線',
    tags: ['舊相', '街景', '輕鐵回憶'],
  },
  {
    id: 'my-local-stop',
    title: '我附近個站',
    subtitle: '由熟悉嘅月台，介紹你嘅街坊日常。',
    area: '全線',
    tags: ['車站', '屋邨', '街坊故事'],
  },
];

export const routeFeatures = [
  {
    id: 'favourite-stops',
    title: '你常搭嘅站',
    description: '收藏常用車站，先睇自己關心嘅到站資訊。',
    label: '到站資訊',
  },
  {
    id: 'routes-and-direction',
    title: '睇清楚方向',
    description: '由車站同路線出發，留意目的地與月台。',
    label: '路線・車站',
  },
  {
    id: 'vehicle-stories',
    title: '每架車都有故事',
    description: '將車迷作品同見聞，連返相關車輛收藏。',
    label: '車輛圖鑑',
  },
];

export const mediaSearches = [
  {
    title: '香港輕鐵新片',
    description: '到 YouTube 搜尋輕鐵影片；發佈時間及內容以原平台為準。',
    query: '香港輕鐵 MTR Light Rail',
  },
  {
    title: '沿線風景與乘搭片段',
    description: '由車窗同月台，發現新界西嘅日常。',
    query: '香港輕鐵 沿線 乘搭',
  },
  {
    title: '輕鐵歷史與車迷分享',
    description: '搵舊片同車迷介紹，記得留意影片嘅拍攝年份。',
    query: '香港輕鐵 歷史 車迷',
  },
];

export const officialLinks = [
  {
    id: 'official-next-train-data',
    title: '輕鐵實時列車服務資訊',
    description: '政府資料一線通上的港鐵官方資料集。',
    url: 'https://data.gov.hk/tc-data/dataset/mtr-lrnt_data-light-rail-nexttrain-data',
  },
  {
    id: 'official-light-rail-colours',
    title: '港鐵輕鐵車輛介紹',
    description: '認識不同年代輕鐵車身配色。',
    url: 'https://estore.mtr.com.hk/en/pages/light-rail-special',
  },
];

export const youtubeSearchUrl = (query) =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;

export const googleImagesUrl = (query = '香港輕鐵') =>
  `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(query)}`;
