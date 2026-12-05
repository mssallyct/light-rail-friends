// Original editorial summaries. Event dates are separate from publication dates.
const sources={
 emsd:['機電工程署・輕鐵發展歷程（2023年會訊）','https://emya.emsd.gov.hk/filemanager/Newsletter/tc/upload/70/NEWS-10-11_26O_B_pdf-compressed%5B1%5D.pdf'],
 kcrc:['九廣鐵路公司・歷史','https://www.kcrc.com/tc/about-kcrc/history.html'],
 legco:['港鐵及運輸及房屋局・輕鐵雙卡車輛服務（2017年）','https://www.legco.gov.hk/yr16-17/chinese/panels/tp/tp_rdp/papers/tp_rdp20170210cb4-500-9-c.pdf'],
 phase5:['港鐵・第五期輕鐵投入服務新聞稿','https://www.mtr.com.hk/archive/corporate/en/press_release/PR-20-075-C.pdf'],
 annual:['港鐵2023年年報・香港客運服務','https://www.mtr.com.hk/archive/corporate/ch/investor/annual2023/C13.pdf'],
 retirement:['無綫新聞・第二期輕鐵退役現場報道','https://www.youtube.com/watch?v=UfSGvNBhja4'],
 voyager:['港鐵・輕鐵發現號特別通知','https://www.mtr.com.hk/archive/ch/pdf/mtr-lightrailvoyager.pdf'],
 chiikawa:['港鐵・CHIIKAWA DAYS 聯合新聞稿','https://www.mtr.com.hk/archive/corporate/en/press_release/JPR-2025-7-9-C.pdf'],
 pets:['港鐵・輕鐵貓狗同行計劃','https://www.mtr.com.hk/ch/customer/main/pet-carrying.html'],
 procurement:['港鐵・新輕鐵採購預審 K5177-26E','https://www.mtr.com.hk/en/corporate/tenders/K5177-26E.html']
};
const rows=[
 ['1984','history','開通與路網','九鐵接下輕鐵建造及營運工作','機電署回顧記錄，九鐵於1984年接受政府邀請，負責新界西北輕鐵。','由規劃走向落實，呢個年份係理解輕鐵起點嘅重要一站。','emsd',null],
 ['1985','history','開通與路網','第一期工程展開','輕鐵第一期於1985年動工。','今日熟悉嘅沿線網絡，由當年嘅建造工程逐步形成。','emsd',null],
 ['1987','history','車輛','首批輕鐵運抵香港','機電署時間線將首批輕鐵抵港列於1987年。','「抵港」同「投入載客服務」係兩個不同階段，整理車輛歷史時要分清楚。','emsd',null],
 ['1988-09','history','開通與路網','輕鐵正式成為新界西北日常','九鐵記錄輕鐵於1988年9月通車，初期服務屯門及元朗。','由屋邨、街道到車站，輕鐵逐漸成為居民生活嘅一部分。呢篇用官方歷史回顧記錄起點。','kcrc',null],
 ['1992','history','車輛','第二期發展與新車投入服務','1992年，第二期路線發展通車，第二期車輛亦投入服務。','睇舊相時，可以留意車身配色同車頭輪廓，再對照所屬年代。','emsd',null],
 ['1993','history','開通與路網','網絡伸延至天水圍','官方文件記錄，輕鐵於1993年伸延至天水圍，配合新市鎮發展。','呢次伸延早於2003年嘅進一步擴展；兩段歷史唔應混為同一次通車。','legco',null],
 ['2003-12','history','開通與路網','西鐵通車，輕鐵增加接駁角色','西鐵於2003年12月投入服務，輕鐵亦增加接駁新鐵路嘅角色。','認識沿線故事，除咗睇單一路線，亦可以留意輕鐵同重鐵網絡點樣連接。','kcrc',null],
 ['2003','history','服務','天水圍路線進入重組階段','隨天水圍網絡發展，部分輕鐵路線於2003至2004年間重組。','官方文件將重組與加強天水圍區內服務連繫起來；路線圖亦因此值得按年份收藏。','legco',null],
 ['2007-12','history','服務','兩鐵合併後由港鐵營運','2007年12月兩鐵合併營運後，輕鐵交由港鐵營運。','舊車票、站牌同車身標示，可以成為觀察不同營運年代嘅線索。','legco',null],
 ['2011','history','車輛','22部新車全數投入服務','2017年官方文件回顧：由2009年起抵港嘅22部新輕鐵，至2011年全數投入服務。','呢個年份記錄整批車投入服務，唔等於第一部車抵港或首日載客。','legco',null],
 ['2020-11-17','news','車輛','第五期輕鐵開始載客','港鐵於11月15日宣布，首兩部第五期輕鐵由11月17日起投入服務，初期以拖卡形式行走610及751綫。','新車改善照明、扶手同吊環配置。本文記錄當時安排，並非今日嘅派車預告。','phase5','2020-11-15'],
 ['2023-02-26','news','車輛','第二期輕鐵告別載客服務','無綫新聞於2023年2月26日報道第二期輕鐵退役，港鐵安排特別班次接載乘客。','新聞影片保留當日告別場面。原片由新聞機構發佈，點擊來源可查看完整報道。','retirement','2023-02-26'],
 ['2023','history','文化','35周年：復刻車與車廠開放日','港鐵2023年年報回顧輕鐵35周年活動，包括車廠開放日及兩部復刻主題輕鐵。','車輛配色、車廠故事同街坊回憶，讓周年活動成為認識輕鐵文化嘅入口。','annual',null],
 ['2025-02','history','文化','輕鐵發現號走進社區','港鐵官方通知回顧，輕鐵發現號屯門專綫由2025年2月推出，其後加入元朗專綫。','旅遊專綫將輕鐵乘搭同社區探索連結。常規服務後來有所調整，請同時閱讀後續公告。','voyager',null],
 ['2025-07-12','news','文化','CHIIKAWA DAYS 主題輕鐵暑期登場','2025年7月9日聯合新聞稿列出主題列車安排：7月12日至8月31日期間，周末於屯門發現號服務。','呢項活動已屬歷史紀錄；舊時間表同紀念套裝資料唔代表現時仍可預訂。','chiikawa','2025-07-09'],
 ['2025-09-01','news','服務','貓狗同行計劃成為日常服務','港鐵資料指出，輕鐵貓狗同行計劃由2025年9月1日起成為日常服務，指定於周末及公眾假期使用。','計劃有同行證、寵物袋及乘車位置等條件；出發前應以官方頁面嘅最新細則為準。','pets',null],
 ['2025-12-26','news','服務','發現號調整常規服務','港鐵通知表示，屯門及元朗發現號於2025年12月26日後暫停周末及公眾假期常規服務。','通知亦提到主題車身插畫大致保留，並探索團體包車等方向。日期係服務調整界線，唔係公告發佈日。','voyager',null],
 ['2026-11-13','news','車輛','新輕鐵採購進入預審程序','港鐵K5177-26E公告邀請新輕鐵採購意向，預審意向截止為2026年11月13日下午2時。','公告涵蓋設計、製造、交付、測試及投入服務工作，屬採購程序，並不代表合約已批出或新車已交付。','procurement',null]
];
export const newsItems=rows.map(([date,kind,category,title,summary,detail,key,publicationDate],i)=>({id:`news-${i+1}`,date,eventDate:date,year:Number(date.slice(0,4)),datePrecision:date.length===4?'year':date.length===7?'month':'day',dateLabel:i===17?'預審意向截止':i===16?'服務調整日期':'事件日期',kind,category,title,summary,body:[summary,detail],publicationDate,sourceTitle:sources[key][0],sourceUrl:sources[key][1],tags:[category,kind==='history'?'歷史回顧':'新聞紀錄']}));
export const newsCoverage={checkedAt:'2026-12-05',note:'精選新聞與歷史資料庫，涵蓋1984年籌建至2026年採購公告。並非所有歷年報道，亦非即時新聞串流；未能核實嘅發佈日期不會補寫。'};
