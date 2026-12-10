(function(){var d=document.documentElement;function set(l){d.setAttribute('data-l',l);d.lang=l;try{localStorage.setItem('lyra.lang',l)}catch(e){}
var bs=document.querySelectorAll('.langsw button');for(var i=0;i<bs.length;i++)bs[i].setAttribute('aria-pressed',String(bs[i].getAttribute('data-l')===l));
var t=document.querySelector('title');if(t&&t.dataset[l])t.textContent=t.dataset[l];}
var bs=document.querySelectorAll('.langsw button');for(var i=0;i<bs.length;i++)bs[i].addEventListener('click',function(){set(this.getAttribute('data-l'))});
set(d.getAttribute('data-l')||'tr');})();
