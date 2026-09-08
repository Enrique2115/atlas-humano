import type {Metadata,Viewport} from 'next';
import './globals.css';

export const metadata:Metadata={
 title:'Atlas Humano',
 description:'Un atlas interactivo del cuerpo humano. Explorá estructuras anatómicas con nombre, mostrá sistemas de órganos e inspeccioná cada pieza en 3D.',
 icons:{icon:'/favicon.svg'},
 openGraph:{
  title:'Atlas Humano',
  description:'Un atlas interactivo del cuerpo humano, con 2.234 piezas anatómicas en 3D.',
  locale:'es_AR',
  type:'website',
 },
};

export const viewport:Viewport={
 width:'device-width',
 initialScale:1,
 viewportFit:'cover',
 themeColor:'#f3f4f4',
};

export default function RootLayout({children}:{children:React.ReactNode}){
 return <html lang="es-AR"><body>{children}</body></html>;
}
