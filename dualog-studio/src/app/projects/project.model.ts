
export interface Project {
  id: string;
  title: string;
  description: string;
  category: string;
  categoryLabel: string;
  year: number;
  imageUrl: string;
  externalUrl: string;
  featured: boolean;
  sortOrder: number;
}


export type ProjectInput = Omit<Project, 'id'>;
