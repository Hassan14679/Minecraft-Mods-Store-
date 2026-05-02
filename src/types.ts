export enum ModLoader {
  Forge = "Forge",
  Fabric = "Fabric",
  Quilt = "Quilt",
  NeoForge = "NeoForge"
}

export interface DownloadLink {
  label: string;
  url: string;
}

export interface Mod {
  id: string;
  title: string;
  description: string;
  version: string;
  loader: ModLoader;
  category: string;
  images: string[];
  downloadLinks: DownloadLink[];
  authorId: string;
  createdAt: any;
  updatedAt?: any;
  ratingCount: number;
  ratingSum: number;
}

export interface Comment {
  id: string;
  modId: string;
  userId: string;
  userName: string;
  content: string;
  createdAt: any;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  avatarUrl?: string;
  bio?: string;
  role: 'user' | 'admin';
  favorites: string[];
}
