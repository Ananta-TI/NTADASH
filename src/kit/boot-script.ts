/** Inline <head> script: applies the saved appearance before first paint. */
const KEY = "ntadash:appearance";
export const BOOT_SCRIPT = `(function(){try{var a=JSON.parse(localStorage.getItem('${KEY}')||'null');var d=document.documentElement;var t=a&&a.theme||'light';if(t==='system')t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';d.dataset.theme=t;if(a&&a.vars){for(var k in a.vars)d.style.setProperty(k,a.vars[k]);d.dataset.surface=a.surface;d.dataset.density=a.density;d.dataset.motion=a.motion;}}catch(e){}})();`;
