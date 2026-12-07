import wardrobe from './assets/pastel/wardrobe.png';
import range from './assets/pastel/range.png';
import room from './assets/pastel/room.png';
import shop from './assets/pastel/shop.png';
import gifts from './assets/pastel/gifts.png';
import feed from './assets/pastel/feed.png';
import play from './assets/pastel/play.png';
import sleep from './assets/pastel/sleep.png';
import clean from './assets/pastel/clean.png';
import money from './assets/pastel/money.png';
import tasks from './assets/pastel/tasks.png';
import work from './assets/pastel/work.svg';
import alarm from './assets/activity/alarm.png';

const icons={wardrobe,range,room,shop,gifts,feed,play,sleep,clean,money,tasks,work,alarm};

export function PastelIcon({name}:{name:keyof typeof icons}){
 return <img className="pastel-icon" data-art={name} src={icons[name]} alt="" draggable={false}/>;
}
