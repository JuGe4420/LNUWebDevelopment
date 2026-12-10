// Shared project data shape used by the UI and Firestore.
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

// When creating a project, Firestore supplies the document ID.
export type ProjectInput = Omit<Project, 'id'>;
