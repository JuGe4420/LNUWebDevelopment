import { Injectable } from '@angular/core';
import type { Project, ProjectInput } from './project.model';

@Injectable({ providedIn: 'root' })
export class ProjectService {
  // Reads Firestore documents, validates their fields, and sorts them for display.
  async getAll(): Promise<Project[]> {
    const [{ db }, { collection, getDocs }] = await Promise.all([
      import('../firebase'),
      import('firebase/firestore'),
    ]);
    const snapshot = await getDocs(collection(db, 'projects'));
    return snapshot.docs
      .map((document) => {
        const data = document.data();

        return {
          id: document.id,
          title: this.readString(data, 'title'),
          description: this.readString(data, 'description'),
          category: this.readString(data, 'category'),
          categoryLabel: this.readString(data, 'categoryLabel'),
          year: this.readNumber(data, 'year'),
          imageUrl: this.readString(data, 'imageUrl'),
          externalUrl: this.readString(data, 'externalUrl'),
          featured: this.readBoolean(data, 'featured'),
          sortOrder: this.readNumber(data, 'sortOrder'),
        };
      })
      .sort((first, second) => first.sortOrder - second.sortOrder);
  }

  async getFeatured(): Promise<Project[]> {
    return (await this.getAll()).filter((project) => project.featured);
  }

  async create(project: ProjectInput): Promise<Project> {
    const [{ db }, { addDoc, collection }] = await Promise.all([
      import('../firebase'),
      import('firebase/firestore'),
    ]);
    const document = await addDoc(collection(db, 'projects'), project);

    return { ...project, id: document.id };
  }

  async update(projectId: string, project: ProjectInput): Promise<void> {
    const [{ db }, { doc, updateDoc }] = await Promise.all([
      import('../firebase'),
      import('firebase/firestore'),
    ]);
    await updateDoc(doc(db, 'projects', projectId), project);
  }

  async delete(projectId: string): Promise<void> {
    const [{ db }, { deleteDoc, doc }] = await Promise.all([
      import('../firebase'),
      import('firebase/firestore'),
    ]);
    await deleteDoc(doc(db, 'projects', projectId));
  }

  private readString(data: Record<string, unknown>, field: string): string {
    // Firestore data is untyped at runtime, so invalid fields should be reported.
    const value = data[field];
    if (typeof value !== 'string') {
      throw new Error(`Project field "${field}" must be a string.`);
    }

    return value;
  }

  private readNumber(data: Record<string, unknown>, field: string): number {
    const value = data[field];
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new Error(`Project field "${field}" must be a number.`);
    }

    return value;
  }

  private readBoolean(data: Record<string, unknown>, field: string): boolean {
    const value = data[field];
    if (typeof value !== 'boolean') {
      throw new Error(`Project field "${field}" must be a boolean.`);
    }

    return value;
  }
}
