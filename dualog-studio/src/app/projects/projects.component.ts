import { Component, OnInit, signal } from '@angular/core';
import { ProjectService } from './project.service';
import { Project } from './project.model';

@Component({
  selector: 'app-projects',
  standalone: false,
  templateUrl: './projects.component.html',
})
export class ProjectsComponent implements OnInit {
  projects = signal<Project[]>([]);
  isLoading = signal(true);
  loadError = signal('');

  constructor(private projectService: ProjectService) {}

  ngOnInit(): void {
    void this.loadProjects();
  }

  private async loadProjects(): Promise<void> {
    try {
      this.projects.set(await this.projectService.getAll());
    } catch (error) {
      console.error('Failed to load projects from Firestore.', error);
      this.loadError.set('Projects from Firestore could not be loaded.');
    } finally {
      this.isLoading.set(false);
    }
  }
}
