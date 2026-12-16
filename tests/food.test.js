const test = require('node:test');
const assert = require('node:assert/strict');
const fd = require('../docs/food.js');
const product = (id, heading, props={}) => ({
  category:'신상', id, heading, title:heading, images:[id+'.jpg'], source:'인스타',
  comment:'딸기 크림이 들어있대요', food:{priority:2,aside:'펄 추가는 안 되나요'}, ...props
});
test('추천 제외, 브랜드별 상한, 다른 식품군을 제목에 반영',()=>{
  const products = [
    product('a','공차 브리또 3종'), product('b','공차 브리또 신메뉴 3종'),
    product('c','공차 치킨'), product('d','공차 라면'), product('e','CU 크림빵'),
    product('f','GS25 아이스크림',{images:['e.jpg']}), product('g','농심 라면'),
    product('h','다른 치킨',{food:{priority:0}}), product('i','딸기 음료',{images:[]}),
    product('j','렉서스 전기차'),product('k','신상 피자',{category:'게임 추천'})
  ];
  const {order,leads} = fd.select(products,new Set(['g']));
  assert.deepEqual(order.map(i=>i.id),['a','c','e']);
  assert.deepEqual(leads.map(i=>i.id),['a','e']);
  assert.equal(fd.select(products,new Set(['a','b']),1).order.length,1);
  assert.deepEqual(fd.select([],new Set()).order,[]);
});
test('한마디 선택과 예전 캐시',()=>{
  const it = product('a','공차 브리또');
  assert.equal(fd.compose(it,false),it.comment);
  assert.equal(fd.compose(it,true),it.comment+'\n'+it.food.aside);
  delete it.food;
  assert.ok(fd.assess(it));
  assert.equal(fd.compose(it,true),it.comment);
  assert.equal(fd.assess({...it,comment:'맛있다고 밝혔다'}),null);
});

test('주차형 기본 제목과 선택형 제품명 제목',()=>{
  const leads=[product('a','편의점 감자칩 외 2종'),product('b','겨울 라떼')];
  assert.equal(fd.title(leads,'12월 3주차'),'[금주의 신상] 12월 3주차');
  assert.match(fd.title(leads,'12월 3주차',true),/편의점 감자칩 & 겨울 라떼/);
});
test('주차가 다른 재보도는 거르고 다른 맛과 이전 주 자료는 남긴다',()=>{
  const history=new Map([['2026-11-30',new Set(['농심 삼계탕라면 봉지면','배스킨라빈스 12월 이달의 맛 길리안 헤이즐넛 프랄린'].map(fd.productKey))]]);
  const week='2026-12-14';
  const products=[
    product('a','농심 삼계탕라면',{week}),
    product('b','배스킨라빈스 길리안 헤이즐넛 프랄린',{week}),
    product('c','농심 매운 삼계탕라면',{week}),
  ];
  assert.deepEqual(fd.select(products,new Set(),17,history).order.map(i=>i.id),['c']);
  for(const date of ['2026-11-23','2026-11-30','2027-01-11'])
    assert.equal(fd.repeated({...products[0],week:date},history),'');
});
