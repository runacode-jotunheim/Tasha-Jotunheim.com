(function(){
  var sub = document.getElementById('season-collection-subtitle');
  var grid = document.getElementById('season-collection-grid');
  var YL = 'Йоль';
  var items = [
    {id:19,img:'attarax.jpg',col:YL,name:'Аттаракс',price:'20 990 ₽'},
    {id:20,img:'rsb.jpg',col:YL,name:'РСБ — Рунная Служба Безопасности',price:'20 490 ₽'},
    {id:21,img:'zolotaya-piramida.jpg',col:YL,name:'Золотая Пирамида',price:'12 490 ₽'},
    {id:22,img:'proryv.jpg',col:YL,name:'Прорыв',price:'10 990 ₽'},
    {id:23,img:'anti-larisa.jpg',col:YL,name:'Анти-Лариса',price:'10 490 ₽'}
  ];
  sub.textContent='Коллекция Йоля 2026';
  grid.innerHTML=items.map(function(it,i,arr){
    var last=i===arr.length-1&&arr.length%2===1;
    var ext=last?'grid-column:1/-1;max-width:480px;margin:0 auto;width:100%':'';
    return '<div class="new-card glass reveal" style="transition-delay:'+(i*0.06)+'s;'+ext+'" onclick="openProductModal('+it.id+')">'
      +'<div class="new-card-img"><img src="assets/img/products/'+it.img+'" alt="'+it.name+'" loading="lazy"></div>'
      +'<div class="new-card-info"><div class="new-card-collection">'+it.col+'</div>'
      +'<div class="new-card-name">'+it.name+'</div>'
      +'<div class="new-card-price">'+it.price+'</div></div></div>';
  }).join('');
})();
