const base=import.meta.env.BASE_URL;
export const logoUrl=base+'branding/escudo-jmr-256.png';
const logoLargeUrl=base+'branding/escudo-jmr-512.png';
export const institutionLogo=(className='')=>`<img src="${logoUrl}" srcset="${logoUrl} 256w, ${logoLargeUrl} 512w" sizes="(max-width: 640px) 100px, 100px" alt="Escudo de la I. E. Juan María Rejas" class="${className}" width="1791" height="2048">`;
