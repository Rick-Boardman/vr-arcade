export function integer(value,min,max=Number.MAX_SAFE_INTEGER){
  if(!Number.isSafeInteger(value)||value<min||value>max)throw new RangeError("arcade: integer outside bounds");
  return value;
}

// Accept a zero-based draw, including a host adapter over dice(seed).
export function drawIndex(draw,size){
  return integer(draw(integer(size,1)),0,size-1);
}
export function percent(draw,chance){
  integer(chance,0,100);
  return drawIndex(draw,100)<chance;
}
