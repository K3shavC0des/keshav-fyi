// Same scroll-progress treatment as the portfolio; theme is set in the HTML.
const progress=document.querySelector('#reg');
function updateNavigation(){
  const height=document.documentElement.scrollHeight-innerHeight;
  progress.style.width=`${height>0?Math.min(100,Math.max(0,scrollY/height*100)):0}%`;
}
addEventListener('scroll',updateNavigation,{passive:true});
addEventListener('resize',updateNavigation);
updateNavigation();
