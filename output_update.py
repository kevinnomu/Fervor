from pathlib import Path


def apply(change):
    section = Path(__file__).with_name('output-project.js').read_text()
    change("by('md-print-pane').append(printNote);", "by('md-print-pane').append(printNote);\n" + section)
    change("async function save(as=false,{fresh=false}={}){const k=kind(),requested=id(k)", "async function save(as=false,{fresh=false,bay=true,onBaySaved}={}){const k=kind(),requested=id(k)")
    change("pending.id===requested&&pending.as===as", "pending.id===requested&&pending.as===as&&pending.bay===bay")
    change("return save(as,{fresh:true});", "return save(as,{fresh:true,bay,onBaySaved});")
    change("await FervorProjectFiles.savePortable({id:doc.id,name,workspace:k,blob,thumbnail});W.notify('Saved '+name+'.fer in Bay');", "if(bay){await FervorProjectFiles.savePortable({id:doc.id,name,workspace:k,blob,thumbnail});onBaySaved?.();W.notify('Saved '+name+'.fer in Bay');}")
    change("W.notify('Saved in Bay. External Save As cancelled.');", "W.notify(bay?'Saved in Bay. External Save As cancelled.':'External Save As cancelled.');")
    change("inFlight.set(k,{id:requested,as,work})", "inFlight.set(k,{id:requested,as,bay,work})")
