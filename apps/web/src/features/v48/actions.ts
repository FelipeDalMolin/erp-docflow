export function openRecord(kind:string,id?:string|string[]) {
  window.dispatchEvent(new CustomEvent('v48:open-record',{detail:{kind,id}}));
}
