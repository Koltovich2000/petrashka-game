import {useId} from 'react';
import reference from './assets/hall-decor-reference.jpg';

// Coordinates share the reference image's pixel grid. The masks leave the
// actor, interface, room background and nearby purchases out of each sprite.
const sprites={
 hallCurtains:{
  viewBox:'244 143 685 415',
  outline:`M251 145H919Q930 148 927 165H913L906 250L895 318L881 368L884 404L895 463L908 539
   L886 548L863 551L841 548L816 552L797 544L809 479L821 424L824 387L810 356L792 305L773 233L761 168
   H420L406 234L383 308L363 361L351 388L351 418L362 464L379 539L358 550L333 555L313 552L288 554
   L261 543L272 494L286 428L290 395L285 366L276 326L266 245L261 166H251Q246 163 247 154Z`,
 },
 hallPlant:{
  viewBox:'735 498 227 276',
  outline:`M815 697L812 685L826 681L814 662Q804 651 776 658Q789 628 814 635L838 670L837 654L823 627
   Q787 589 738 610Q758 578 796 577L817 587L807 570L774 545Q815 529 845 578
   Q839 520 911 499Q896 543 865 565L857 594Q900 544 959 575Q927 579 905 602L877 621L867 655
   Q894 614 930 647Q901 639 881 657L867 683L893 685Q904 693 901 719L891 743L883 764L867 773L844 770
   L831 763L821 743L813 721Z`,
 },
 hallBookcase:{
  viewBox:'925 141 328 679',
  outline:`M929 270L1138 193L1123 193L1114 180L1128 168L1153 161L1148 143L1174 146L1190 155L1204 145
   L1212 157L1229 155L1240 170L1250 194L1233 193L1239 211L1242 239L1234 261L1246 278L1244 310
   L1234 326L1243 355L1244 396L1237 434L1224 427L1218 394L1204 373L1190 352L1187 587L1136 587L1129 608
   V804L948 773L929 765V590L963 575L931 562Z`,
 },
 hallSofa:{
  viewBox:'84 578 709 243',
  outline:`M86 658L121 645L124 620L136 616Q138 587 170 587L270 581Q305 579 316 591Q340 581 365 582
   H427Q451 581 459 588Q478 580 500 585V790L196 820L162 817L153 805L98 796L84 781Z
   M732 640Q779 645 787 658L791 762L781 767L778 777L743 782L735 775L715 773L716 719L701 707L712 690
   L717 667Z`,
 },
 hallLamp:{
  viewBox:'9 493 148 341',
  outline:`M12 576L42 502Q46 495 68 495H102Q116 495 125 500L154 575Q148 582 89 585V799L116 806
   L122 815L117 824L92 831H66L38 824L34 815L39 806L68 799V585Q28 585 12 580Z`,
 },
 hallSpeaker:{
  viewBox:'1130 583 121 259',
  outline:'M1133 594L1143 588H1229L1247 592V831L1226 838L1141 832L1133 826Z',
 },
 yoga:{
  viewBox:'128 976 290 98',
  outline:'M132 1017Q139 982 165 978H388Q410 980 416 1014V1034Q410 1069 388 1072L155 1068Q136 1064 131 1044Z',
 },
 dumbbells:{
  viewBox:'854 947 248 137',
  outline:`M857 1000L863 988L870 974L896 968L911 980L946 971L952 954L971 948L985 952L995 965L1003 994
   L991 1007L984 1009L997 1018L1038 1009L1044 997L1063 991L1081 995L1091 1010L1098 1035L1096 1053
   L1081 1062L1059 1066L1048 1055L1008 1065L1003 1077L978 1083L961 1076L953 1064L947 1041L951 1026
   L962 1021L954 1012L917 1021L911 1035L893 1041L877 1038L865 1027Z`,
 },
} as const;
export type HallDecorKind=keyof typeof sprites;

export function isHallDecor(kind:string):kind is HallDecorKind{
 return Object.hasOwn(sprites,kind);
}

export function hallFurnitureSilhouette(kind:'yoga'|'dumbbells'){
 return sprites[kind];
}

function SofaUpholstery({id}:{id:string}){
 const seatClip=id+'-texture';
 return <>
  <defs>
   <linearGradient id={id} x2="0" y2="1">
    <stop stopColor="#a65d99"/><stop offset=".33" stopColor="#78447e"/><stop offset="1" stopColor="#432555"/>
   </linearGradient>
   <clipPath id={seatClip}><path d="M494 586H698L721 612L739 673V769L494 791Z"/></clipPath>
  </defs>
  <g fill={`url(#${id})`} stroke="#342037" strokeWidth="5" strokeLinejoin="round">
   <path d="M480 600Q498 581 528 584H646Q669 584 679 600L704 692H475Z"/>
   <path d="M641 598Q670 589 694 596Q720 598 727 618L751 687L693 709Z"/>
   <path d="M464 698L489 685H676L729 687L745 707V730L714 740L471 760Z"/>
   <path d="M498 750L740 731V769L498 791Z"/>
  </g>
  <path d="M487 596Q500 589 528 590H642Q660 589 673 602M658 601Q692 594 710 609M481 707L703 692L728 698"
   fill="none" stroke="#e4a7ac" strokeWidth="3"/>
  <g clipPath={`url(#${seatClip})`}>
   <svg x="492" y="583" width="247" height="210" viewBox="306 583 190 209" preserveAspectRatio="none">
    <image href={reference} width="1254" height="1254" preserveAspectRatio="none"/>
   </svg>
  </g>
 </>;
}

export function HallDecorArt({kind,fit=false}:{kind:HallDecorKind;fit?:boolean}){
 const clipId=useId();
 const {viewBox,outline}=sprites[kind];
 return <svg viewBox={viewBox} preserveAspectRatio={fit?'xMidYMid meet':'none'} className="furniture-art" data-decor-art={kind} aria-hidden="true">
  <defs><clipPath id={clipId}><path d={outline}/></clipPath></defs>
  {kind==='hallSofa'&&<SofaUpholstery id={clipId+'-seat'}/>}
  {kind==='hallBookcase'&&<path d="M932 271L1186 180V809L1152 819L932 767Z" fill="#522d51" stroke="#341e35" strokeWidth="6"/>}
  <image href={reference} width="1254" height="1254" preserveAspectRatio="none" clipPath={`url(#${clipId})`}/>
  {kind==='hallSpeaker'&&<>
   <ellipse className="speaker-woofer" cx="1186" cy="675" rx="16" ry="19" fill="#be86ff" opacity=".34" style={{transformOrigin:'1186px 675px'}}/>
   <ellipse className="speaker-woofer" cx="1185" cy="753" rx="16" ry="19" fill="#be86ff" opacity=".34" style={{transformOrigin:'1185px 753px'}}/>
   <path className="speaker-led" d="M1197 614h6v4h-6z" fill="#ffcb72"/>
  </>}
 </svg>;
}
