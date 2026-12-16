// Weekly selection is computed in the browser so hidden and previously copied items stay private.
const FoodDesk = (() => {
  const types = [
    ['식사', /와퍼|징거|피자|버거|치킨|샌드위치|산도|타코|브리또|도시락|김밥|국밥|정식|곱창|우동|국수|라면|라멘|짜장|볶음면|사발면|칼면|파스타|스테이크|불고기|떡볶이|만두|닭강정|탕수육|비빔밥|제육|오차즈케|주먹밥|볶음밥|핫도그|돈까스|돈가스|순대|부대찌개|갈비|볶음탕|덮밥/],
    ['간식', /구미|자반|콘칲|과자|감자칩|스낵|쿠키|초코파이|팝콘|크래커|젤리|캔디|빼빼로|불오징어집|칸쵸|스키틀즈|포카칩|꼬깔콘|초콜릿|비스킷|프레첼|나초|오레오|꼬북칩/],
    ['디저트', /케이크|크림빵|샌드|아이스크림|브륄레|프랄린|디저트|빙수|와플|크루아상|도넛|도너츠|팬케익|호떡|계란빵|붕어빵|치즈빵|마카롱|파이|푸딩|호빵|케익|찹쌀떡|빵|휘낭시에|롤케익|크로플|요거트|타르트/],
    ['음료', /음료|라떼|커피|아메리카노|에이드|프라푸치노|티라떼|밀크티|주스|스무디|콜라|사이다|오르조|맥주|소주|와인|하이볼|막걸리|위스키|스파클링|뱅쇼|탄산|우유|두유|밀크셰이크|밀크쉐이크/]
  ];
  const clean = s => String(s || '').toLowerCase().replace(/[^가-힣a-z0-9]/g,'');
  const key = h => clean(h).replace(/신메뉴|신제품|신상|신규|[0-9]+종|출시/g,'');
  // 다른 기사로 다시 나온 상품은 브랜드와 상품명으로 비교한다.
  const productKey = h => key(h).replace(/\d+월(?:이달의맛)?|이달의맛|봉지면$|한정판매$/g,'');
  function repeated(it, history) {
    if(it.food?.previousWeek) return it.food.previousWeek;
    const name = productKey(it.heading);
    if(!name || !it.week) return '';
    for(const [week, names] of history){
      const age = (Date.parse(it.week) - Date.parse(week))/86400000;
      if(age>0 && age<=35 && names.has(name)) return week;
    }
    return '';
  }
  function same(a,b) {
    const x = key(a.heading), y = key(b.heading);
    if(!x || !y) return false;
    if(x===y || (Math.min(x.length,y.length)>=7 && (x.endsWith(y)||y.endsWith(x)))) return true;
    return a.images.some(u => b.images.includes(u));
  }
  function assess(it) {
    const h=it.heading?.trim() || '', c=it.comment?.trim() || '';
    const info=it.food;
    const text=h+' '+c;
    if(info?.priority===0 || !h || !c || !it.images?.length || it.note) return null;
    if(/신제품 모음|먹거리 모음|[외등] 연말 신제품|팝업|공장|생산설비|영업이익|신규 매장|채용|증권|신차|전기차|SUV|렉서스|마케팅|신규점|콘서트|피규어|굿즈|키링|체험단|수상 소식|세미나|가맹점|이벤트|판매량|매출|증정 행사|공모전|할인전|한정 제품$|바리스타용/i.test(h)) return null;
    if(/(?:기자[ =]|보도자료|밝혔다|공략한다|재배지|생산능력|[가-힣]했다\.|https?:\/\/)/.test(c) || c.length>180 || h.length>42) return null;
    const type = types.find(([,re])=>re.test(h)) || types.find(([,re])=>re.test(c));
    if(!type && !info?.priority) return null;
    if(!info && !/인스타/.test(it.source)){
      const name=clean(h.split(/\s/)[0]);
      if(name.length>=3 && !clean(it.title).includes(name) && !h.split(/\s/).some(w=>clean(w).length>=4 && clean(it.title).includes(clean(w)))) return null;
    }
    let score=(info?.priority??2)*12 + Math.min(60,Number(it.score)||0)*0.05;
    if(/협업|재출시|이달의 맛|시즌|겨울|[0-9]+년 만/.test(text)) score+=3;
    if(/편의점|GS25|CU |세븐일레븐|이마트24|버거|치킨|라면|라떼|호빵|과자|감자칩|초코|아이스크림/i.test(h)) score+=2;
    if(/\d원|\d+월\s?\d+일|[0-9]종|한정|콜라보/.test(text)) score+=3;
    if(c.includes('\n')) score+=2;
    if(/할인|프로모션|행사/.test(c)) score-=4;
    return {it, group:type?.[0] || '기타', score};
  }
  function select(items, excluded, limit=17, history=new Map()) {
    const ranked=items.filter(i=>i.category==='신상' && !excluded.has(i.id) && !repeated(i,history)).map(assess).filter(Boolean);
    ranked.sort((a,b)=>b.score-a.score || a.it.id.localeCompare(b.it.id));
    const chosen=[], counts=new Map();
    while(ranked.length && chosen.length<limit){
      const value=x=>x.score-6*(counts.get(x.group)||0);
      const best=ranked.reduce((a,b)=>value(a)>=value(b)?a:b);
      ranked.splice(ranked.indexOf(best),1);
      const brand=clean(best.it.heading.split(/\s/)[0]);
      const cap = /^(cu|gs25|세븐일레븐|이마트24)$/.test(brand) ? 3 : 2;
      if(chosen.some(x=>same(x.it,best.it)) || chosen.filter(x=>x.brand===brand).length>=cap) continue;
      chosen.push({...best,brand});
      counts.set(best.group,(counts.get(best.group)||0)+1);
    }
    // Let two striking products lead the headline, then group related foods together.
    const lead=chosen[0], next=chosen.find(x=>x.group!==lead.group) || chosen[1];
    const groups=[...new Set(chosen.map(x=>x.group))];
    const order=groups.flatMap(g=>chosen.filter(x=>x.group===g).map(x=>x.it));
    return {order, leads:[lead,next].filter(Boolean).map(x=>x.it)};
  }
  function title(leads, label, detailed=false) {
    if(!detailed || !leads.length) return '[금주의 신상] '+label;
    const names=leads.map(x=>x.heading.replace(/\s+외\s*\d+종$/, '')).join(' & ');
    return '[금주의 신상] '+names+(leads.length>1?' 등 ':' · ')+label+' 식음료 신제품';
  }
  function compose(it, withAside) {
    const lines=(it.comment||'').trim().split(/\n+/);
    if(withAside && it.food?.aside && !lines.includes(it.food.aside)) lines.push(it.food.aside);
    return lines.join('\n');
  }
  return {select, title, compose, same, assess, productKey, repeated};
})();
if(typeof module!=='undefined') module.exports=FoodDesk;
