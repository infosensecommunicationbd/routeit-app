
export type Language = 'en' | 'km' | 'it' | 'fr' | 'es' | 'hi';

export type ViewPath = 
  | 'home' | 'bike' | 'car' | 'courier' | 'parcel' | 'food' | 'rentals' 
  | 'earn-page' | 'how-it-works-page' | 'blog-list' | 'blog-detail' 
  | 'about-us' | 'our-team' | 'terms' | 'privacy' | 'careers' 
  | 'press-list' | 'press-detail' | 'contact-page'
  | 'get-started' | 'auth-user' | 'auth-merchant';

export interface Service {
  id: ViewPath;
  title: string;
  description: string;
  icon: string;
  color: string;
  longDescription?: string;
  image?: string;
  features?: string[];
}

export interface BlogItem {
  id: string;
  title: string;
  excerpt: string;
  content: string;
  image: string;
  date: string;
  author: string;
  readTime: string;
  category: string;
}

export interface PressRelease {
  id: string;
  title: string;
  date: string;
  location: string;
  category: 'Corporate' | 'Tech' | 'Expansion' | 'Sustainability';
  excerpt: string;
  content: string;
  image: string;
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}
