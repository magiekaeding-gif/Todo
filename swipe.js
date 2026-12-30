/**
 * swipe.js: touch / mouse gestures for list rows.
 *
 *  - Drag a row to the RIGHT: it gets shorter from the left and a check appears (complete).
 *  - Drag a row to the LEFT: it gets shorter from the right and a cross appears (delete).
 *    Past 45 % of the width and let go: the action happens. Between 40 px and that: the row rests open and the
 *    icon can be tapped. Less: it snaps back.
 *  - Optional: press and hold a row for half a second, then drag it up or down to reorder (manual order only).
 *
 * Markup expected inside the root:
 *   <div class="item" data-id="..."> <button class="rv l" data-act="r">..</button> <button class="rv r" data-act="l">..</button> <div class="row">..</div> </div>
 * The row follows the finger through the CSS variable --x (see styles.css).
 */
const OPEN=72,LONG=450,THRESH=.45;

export function makeSwipe(root,o){
  // o: { onRight(id), onLeft(id), canRight(id), canLeft(id), canReorder(), onReorder(fromIndex,toIndex) }
  let cur=null,suppress=false;
  const items=()=>[...root.querySelectorAll(':scope > .item')];
  const setX=(it,x)=>{
    it.style.setProperty('--x',x+'px');
    it.dataset.drag=x>0?'right':x<0?'left':'';
    it.classList.toggle('swiping',x!==0);
    it.classList.toggle('armed',Math.abs(x)>=it.offsetWidth*THRESH);
  };
  const close=it=>{if(!it)return;it.classList.add('settle');setX(it,0);it.dataset.open='';setTimeout(()=>it.classList.remove('settle'),220)};
  const closeAll=except=>items().forEach(it=>{if(it!==except&&it.dataset.open)close(it)});

  root.addEventListener('pointerdown',e=>{
    if(e.button>0||e.target.closest('.rv,[data-noswipe]')||(e.target.matches('input,textarea')&&document.activeElement===e.target))return;   // a text field only swipes while it is not being edited
    const it=e.target.closest('.item');if(!it||!root.contains(it))return;
    const openOne=items().find(i=>i.dataset.open);
    if(openOne&&openOne!==it){suppress=true;setTimeout(()=>suppress=false,400)}   // this tap only closes the open row
    closeAll(it);
    cur={it,id:it.dataset.id,x0:e.clientX,y0:e.clientY,base:it.dataset.open==='right'?OPEN:it.dataset.open==='left'?-OPEN:0,mode:null,pid:e.pointerId,w:it.offsetWidth};
    if(o.canReorder?.())cur.timer=setTimeout(()=>{
      if(!cur||cur.mode)return;
      cur.mode='drag';cur.rects=items().map(i=>i.getBoundingClientRect());cur.from=items().indexOf(it);
      it.classList.add('lift');try{navigator.vibrate?.(15)}catch{}
      try{it.setPointerCapture(cur.pid)}catch{}
    },LONG);
  });
  root.addEventListener('pointermove',e=>{
    if(!cur||e.pointerId!==cur.pid)return;
    const dx=e.clientX-cur.x0,dy=e.clientY-cur.y0;
    if(!cur.mode){
      if(Math.abs(dx)>10&&Math.abs(dx)>Math.abs(dy)*1.2){
        cur.mode='swipe';clearTimeout(cur.timer);cur.it.classList.remove('settle');
        try{cur.it.setPointerCapture(cur.pid)}catch{}
      }else if(Math.abs(dy)>10){clearTimeout(cur.timer);cur.mode='scroll'}
    }
    if(cur.mode==='swipe'){
      let x=cur.base+dx;
      const canR=o.canRight?.(cur.id)!==false,canL=o.canLeft?.(cur.id)!==false;
      if(x>0&&!canR)x=0;if(x<0&&!canL)x=0;
      x=Math.max(-cur.w*.92,Math.min(cur.w*.92,x));
      setX(cur.it,x);cur.x=x;
    }else if(cur.mode==='drag')cur.it.style.transform=`translateY(${dy}px)`;
  });
  const end=e=>{
    if(!cur||(e&&e.pointerId!==cur.pid))return;
    const c=cur;cur=null;clearTimeout(c.timer);
    const cancelled=e?.type==='pointercancel';
    if(c.mode==='swipe'){
      suppress=true;setTimeout(()=>suppress=false,60);
      const x=c.x||0,a=Math.abs(x),right=x>0;
      c.it.classList.add('settle');
      if(a>=c.w*THRESH&&!cancelled){
        setX(c.it,right?c.w:-c.w);
        setTimeout(()=>(right?o.onRight:o.onLeft)?.(c.id),190);
      }else if(a>=40&&!cancelled){setX(c.it,right?OPEN:-OPEN);c.it.dataset.open=right?'right':'left'}
      else{setX(c.it,0);c.it.dataset.open=''}
      setTimeout(()=>c.it.classList.remove('settle'),220);
    }else if(c.mode==='drag'){
      suppress=true;setTimeout(()=>suppress=false,60);
      const dy=(e?.clientY??c.y0)-c.y0,mid=c.rects[c.from].top+c.rects[c.from].height/2+dy;
      let to=c.rects.findIndex(r=>mid<r.top+r.height);if(to<0)to=c.rects.length-1;
      c.it.classList.remove('lift');c.it.style.transform='';
      if(!cancelled&&to!==c.from)o.onReorder?.(c.from,to);
    }
  };
  root.addEventListener('pointerup',end);root.addEventListener('pointercancel',end);
  // while an item is being dragged for reordering, the page must not scroll
  root.addEventListener('touchmove',e=>{if(cur&&cur.mode==='drag'&&e.cancelable)e.preventDefault()},{passive:false});
  root.addEventListener('contextmenu',e=>{if(e.target.closest('.item'))e.preventDefault()});
  // a drag must not count as a tap, and a tap on an open row only closes it
  root.addEventListener('click',e=>{
    if(suppress){suppress=false;e.stopPropagation();e.preventDefault();return}
    const it=e.target.closest('.item');
    if(it&&it.dataset.open&&!e.target.closest('.rv')){e.stopPropagation();e.preventDefault();close(it)}
  },true);
  const ac=new AbortController();
  document.addEventListener('pointerdown',e=>{if(!root.contains(e.target))closeAll()},{signal:ac.signal});
  return {closeAll,destroy:()=>ac.abort()};
}
