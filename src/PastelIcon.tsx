import wardrobe from './assets/pastel/wardrobe.webp';
import range from './assets/pastel/range.webp';
import room from './assets/pastel/room.webp';
import shop from './assets/pastel/shop.webp';
import gifts from './assets/pastel/gifts.webp';
import feed from './assets/pastel/feed.webp';
import play from './assets/pastel/play.webp';
import sleep from './assets/pastel/sleep.webp';
import clean from './assets/pastel/clean.webp';
import money from './assets/pastel/money.png';
import tasks from './assets/pastel/tasks.webp';
import work from './assets/pastel/work.svg';
import alarm from './assets/activity/alarm.png';

const icons={wardrobe,range,room,shop,gifts,feed,play,sleep,clean,money,tasks,work,alarm};

export function PastelIcon({name}:{name:keyof typeof icons}){
 return <img className="pastel-icon" data-art={name} src={icons[name]} alt="" draggable={false}/>;
}
