export interface BrandKit {
  logo: string;
  primary: string;
  accent: string;
  phone: string;
  whatsapp: string;
  facebook: string;
  shopName: string;
}

export const EMPTY_BRAND: BrandKit = {
  logo: '', primary: '#134E4A', accent: '#FBBF24', phone: '', whatsapp: '', facebook: '', shopName: '',
};
