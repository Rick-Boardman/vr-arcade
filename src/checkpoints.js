// Optimistic check against the last observed serialized value. No locking.
// Storage errors propagate. Callers validate and confirm before committing.
export function commitSlot(storage, key, expected, next) {
  if(![expected,next].every(v=>v===null||typeof v==="string"))
    throw new TypeError("checkpoints: expected strings or null");
  if(storage.getItem(key)!==expected)return false;
  if(next===expected)return true;
  if(next===null)storage.removeItem(key);
  else storage.setItem(key,next);
  return true;
}

export function checkpoint(storage, slots, raw, manual=false) {
  const field=manual?"checkpoint":"auto";
  const key=slots.key+(manual?".checkpoint":"");
  if(!commitSlot(storage,key,slots[field],raw))return false;
  slots[field]=raw;
  return true;
}
