// Exact field definitions from the supplied Etalon price form.
const PG_ET_FIELDS = [
  ['fakeField-translate-3-1','Коротка зформована назва',['fakeField-translate-3-1','fakeField-translate-3-2']],
  ['fakeField-translate-0-1','Повна зформована назва',['fakeField-translate-0-1','fakeField-translate-0-2']],
  ['fakeField-translate-4-1','Зформована назва суфікса',['fakeField-translate-4-1','fakeField-translate-4-2']],
  ['parent','Предок'],['ID','ID'],['extID','ExtID',null,true],['code','Артикул'],
  ['offerIDSA','offerIDSA',null,true],['price','Ціна'],['priceOld','«Стара» ціна'],['inStock','На складі'],
  ['dateShipment','Відправка товару',null,true],['barCode','BarCode',null,true],
  ['images','Images Upload Toolbar',[]],
  ['pr-135','Кількість вантажних місць',null,true],['pr-138','Глибина в упаковці',null,true],
  ['pr-137','Ширина в упаковці',null,true],['pr-136','Висота в упаковці',null,true],['pr-139','Вага в упаковці',null,true],
  ['pr--1',"Об’єм/Вага",['pr--1','pr--1|unit']],['pr-13','Смак'],['pr-134','Розмір'],
  ['pr--2','Стан',['pr--2','pr--2|clarification-1','pr--2|clarification-2']],
  ['pr--2|clarification-1','Уточнення стану',['pr--2|clarification-1','pr--2|clarification-2']],
  ['fakeField-translate-5-1','Склад (состав)',['fakeField-translate-5-1','fakeField-translate-5-2']],
  ['fakeField-translate-6-1','Вміст елементів в 1й порції',['fakeField-translate-6-1','fakeField-translate-6-2']],
  ['fakeField-translate-2-1','Уточнення до назви смаку',['fakeField-translate-2-1','fakeField-translate-2-2'],true]
].map(([id,label,names,hidden=false])=>({id,label,names:names??[id],hidden}));
