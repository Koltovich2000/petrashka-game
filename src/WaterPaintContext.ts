import {createContext} from 'react';
import type {AvatarLayer} from './PixelAvatar';
import type {HairPaint} from './waterPaint';

export type WaterStain = {key:string;layer:AvatarLayer;x:number;y:number;expiresAt:number};
export const WaterPaintContext = createContext<{hair:HairPaint;stains:readonly WaterStain[]}>({hair:{},stains:[]});
