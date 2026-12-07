import {useId} from 'react';
import pig from './assets/secret-pig.png';

const leftArmCut='M0 128H96L139 222L84 262H0Z';
const rightArmCut='M480 128H384L343 222L396 262H480Z';
const leftArm='M0 125H112L154 232L96 274H0Z';
const rightArm='M480 125H368L328 232L384 274H480Z';
// The inner edge follows the fold. A small overlap hides its antialiased edge under the head.
const leftEarTipCut='M60 40H149L120 127H60Z';
const rightEarTipCut='M321 40H410V127H350Z';
const leftEarTip='M60 40H153L124 127H60Z';
const rightEarTip='M317 40H410V127H346Z';
const leftEye='M184 111H211V116H218V122H224V130H219V135H215V141H209V148H179V143H174V138H172V123H177V116H184Z';
const rightEye='M273 104H291V107H299V113H305V131H299V136H281V133H275V128H269V124H262V114H268V109H273Z';

export function SecretPigArt(){
 const id=useId();
 const sprite=`#${id}-sprite`;
 const region=(name:string)=>`url(#${id}-${name})`;
 return <svg className="secret-pig-art" viewBox="0 42 480 433" role="img" aria-label="Тайный свин">
  <defs>
   <image id={`${id}-sprite`} href={pig} width="480" height="480"/>
   <mask id={`${id}-body`} maskUnits="userSpaceOnUse" x="0" y="0" width="480" height="480">
    <path d="M0 0H480V480H0Z" fill="white"/>
    <path d={leftArmCut} fill="black"/>
    <path d={rightArmCut} fill="black"/>
    <path d={leftEarTipCut} fill="black"/>
    <path d={rightEarTipCut} fill="black"/>
   </mask>
   <clipPath id={`${id}-left-ear-tip`}><path d={leftEarTip}/></clipPath>
   <clipPath id={`${id}-right-ear-tip`}><path d={rightEarTip}/></clipPath>
   <clipPath id={`${id}-left-arm`}><path d={leftArm}/></clipPath>
   <clipPath id={`${id}-right-arm`}><path d={rightArm}/></clipPath>
   <clipPath id={`${id}-left-eye`}><path d={leftEye}/></clipPath>
   <clipPath id={`${id}-right-eye`}><path d={rightEye}/></clipPath>
   <clipPath id={`${id}-belly`}><ellipse cx="240" cy="320" rx="131" ry="76"/></clipPath>
  </defs>
  <g fill="#291a2b" opacity=".34">
   <ellipse cx="115" cy="473" rx="47" ry="6"/>
   <ellipse cx="351" cy="473" rx="47" ry="6"/>
  </g>
  <g className="secret-pig-ear-tip secret-pig-ear-tip-left">
   <use href={sprite} clipPath={region('left-ear-tip')}/>
  </g>
  <g className="secret-pig-ear-tip secret-pig-ear-tip-right">
   <use href={sprite} clipPath={region('right-ear-tip')}/>
  </g>
  <g className="secret-pig-arm secret-pig-arm-left">
   <use href={sprite} clipPath={region('left-arm')}/>
  </g>
  <g className="secret-pig-arm secret-pig-arm-right">
   <use href={sprite} clipPath={region('right-arm')}/>
  </g>
  <use href={sprite} mask={region('body')}/>
  <g className="secret-pig-belly-motion" clipPath={region('belly')}>
   <use href={sprite}/>
  </g>
  <g clipPath={region('left-eye')}>
   <path d={leftEye} fill="#f697b4"/>
   <g className="secret-pig-eye">
    <path d={leftEye} fill="#fff3ef"/>
    <g className="secret-pig-pupil">
     <path d="M195 120H210V133H207V137H195Z" fill="#21131c"/>
     <path d="M197 122H201V126H197Z" fill="#fff"/>
    </g>
   </g>
  </g>
  <g clipPath={region('right-eye')}>
   <path d={rightEye} fill="#f697b4"/>
   <g className="secret-pig-eye">
    <path d={rightEye} fill="#fff3ef"/>
    <g className="secret-pig-pupil">
     <path d="M277 112H292V125H289V129H277Z" fill="#21131c"/>
     <path d="M279 114H283V118H279Z" fill="#fff"/>
    </g>
   </g>
  </g>
 </svg>;
}
