function ordered(arr){
 const order=version().order
 if(!order)return arr
 const rank=o=>order.includes(o.id)?order.indexOf(o.id):Infinity
 return [...arr].sort((a,b)=>rank(a)-rank(b))
}
function moveItem(arr,o,direction){
 const items=ordered(arr),i=items.indexOf(o)
 items.splice(i,1);items.splice(i+direction,0,o)
 const order=version().order||[]
 const ids=items.map(item=>item.id)
 version().order=[...order.filter(id=>!ids.includes(id)),...ids]
}
