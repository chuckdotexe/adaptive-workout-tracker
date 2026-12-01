// Only call from an explicit refresh or a confirmed workout submission.
export async function applyAppUpdate() {
  if (!('serviceWorker' in navigator) || !navigator.onLine) return false;
  const registration = await navigator.serviceWorker.getRegistration();
  if (!registration) return false;
  await registration.update();
  let worker = registration.waiting || registration.installing;
  if (!worker) return false;
  if (worker.state !== 'installed') {
    await new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>{worker.removeEventListener('statechange',change);reject(Error('App update is still downloading; try Refresh Git again.'));},15000);
      function change(){if(worker.state==='installed'||worker.state==='redundant'){clearTimeout(timeout);worker.removeEventListener('statechange',change);worker.state==='installed'?resolve():reject(Error('App update could not install.'));}}
      worker.addEventListener('statechange',change);change();
    });
  }
  worker=registration.waiting || worker;
  await new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>{navigator.serviceWorker.removeEventListener('controllerchange',change);reject(Error('App update is not active yet; try Refresh Git again.'));},15000);
    function change(){clearTimeout(timeout);navigator.serviceWorker.removeEventListener('controllerchange',change);resolve();}
    navigator.serviceWorker.addEventListener('controllerchange',change);
    worker.postMessage({type:'ACTIVATE_UPDATE'});
  });
  // A fresh navigation bypasses the previous HTML cache; local recovery is untouched.
  const url=new URL(location.href);url.searchParams.set('app-update',Date.now().toString());location.replace(url.href);
  return true;
}
