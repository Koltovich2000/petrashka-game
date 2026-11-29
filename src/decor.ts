export const bathDecorReference = {width:1371,height:1147};
export const bathDecorBounds = {
 vanity: {left:418,top:123,width:433,height:505},
 towels: {left:12,top:237,width:233,height:93},
 sconces: {left:408,top:167,width:491,height:130},
};

// Each position is measured from the center of the object's bottom edge.
function bathDecorPlacement(art:keyof typeof bathDecorBounds){
 const {left,top,width,height}=bathDecorBounds[art];
 return {
  x:(left+width/2)/bathDecorReference.width,
  y:(top+height)/bathDecorReference.height,
  width:100*width/bathDecorReference.width,
  height:100*height/bathDecorReference.height,
 };
}

export const decorCatalog=[
 {id:'hallSpeaker',art:'hallSpeaker',name:'Музыкальная колонка',location:'hall',price:2200,level:3,x:.943,y:.63,width:9.6,height:21,floor:true},
 {id:'roomPlant',art:'plant',name:'Растение в горшке',location:'room',price:850,level:2,x:0.33,y:0.751,width:11,floor:true},
 {id:'roomRug',art:'rug',name:'Ковёр для комнаты',location:'room',price:1250,level:2,x:0.515,y:0.901,width:47,floor:false},
 {id:'entryPrint',art:'entryPicture',name:'Картина с городом',location:'hallway',price:550,level:2,x:0.099,y:0.432,width:14,height:19,floor:false},
 {id:'entryShelf',art:'entryBooks',name:'Полка с книгами для прихожей',location:'hallway',price:1000,level:2,x:0.104,y:0.226,width:15,height:10.5,floor:false},
 {id:'entryKitchen',art:'entryKitchen',name:'Кухонный гарнитур с холодильником',location:'hallway',price:3500,level:2,x:0.546,y:0.547,width:51,height:40,floor:true},
 {id:'entryPlant',art:'entryPlant',name:'Растение для прихожей',location:'hallway',price:850,level:2,x:0.25,y:0.589,width:15,height:28,floor:true},
 {id:'entrySofa',art:'entrySofa',name:'Диван для прихожей',location:'hallway',price:2400,level:2,x:0.168,y:0.73,width:33.6,height:34,floor:true},
 {id:'hallLamp',art:'hallLamp',name:'Торшер для зала',location:'hall',price:1150,level:2,x:.062,y:.62,width:11.7,height:26.5,floor:true},
 {id:'hallSofa',art:'hallSofa',name:'Диван для зала',location:'hall',price:2600,level:2,x:.35,y:.61,width:57,height:20,floor:true},
 {id:'hallBookcase',art:'hallBookcase',name:'Стеллаж с книгами',location:'hall',price:1750,level:2,x:.865,y:.605,width:26,height:48,floor:true},
 {id:'hallPlant',art:'hallPlant',name:'Монстера для зала',location:'hall',price:950,level:2,x:.675,y:.567,width:18,height:22,floor:true},
 {id:'hallCurtains',art:'hallCurtains',name:'Шторы на окно в зале',location:'hall',price:1500,level:2,x:.5,y:.39,width:70,height:36,floor:false},
 {id:'bathVanity',art:'vanity',name:'Тумба с раковиной и зеркалом',location:'bathroom',price:2100,level:2,...bathDecorPlacement('vanity'),floor:true},
 {id:'bathShelf',art:'towels',name:'Полка с полотенцами',location:'bathroom',price:650,level:2,...bathDecorPlacement('towels'),floor:false},
 {id:'bathSconces',art:'sconces',name:'Парные бра для ванной',location:'bathroom',price:1100,level:2,...bathDecorPlacement('sconces'),floor:false},
] as const;
export type DecorItem=typeof decorCatalog[number];
export type DecorArtName=DecorItem['art'];
