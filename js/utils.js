export const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const refs = ids => '<span class="refs">史料：'+ids.map(id=>'<a href="sources.html#'+id+'">['+id.slice(1)+']</a>').join(' ')+'</span>';
