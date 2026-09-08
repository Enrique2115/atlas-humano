import type {NextConfig} from 'next';

const nextConfig:NextConfig={
 async headers(){
  return [
   {
    // Las mallas y el catálogo tienen contenido inmutable: se versionan con el deploy.
    source:'/models/:path*',
    headers:[{key:'Cache-Control',value:'public, max-age=31536000, immutable'}],
   },
  ];
 },
};

export default nextConfig;
