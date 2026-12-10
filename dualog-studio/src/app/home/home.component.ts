import { Component, OnInit, signal } from '@angular/core';
import type { Project } from '../projects/project.model';
import { ProjectService } from '../projects/project.service';

@Component({
  selector: 'app-home',
  standalone: false,
  templateUrl: './home.component.html',
})
export class HomeComponent implements OnInit {
  readonly featuredProjects = signal<Project[]>([]);
  readonly featuredProjectsError = signal('');
  readonly isLoadingFeaturedProjects = signal(true);

  constructor(private projectService: ProjectService) {}

  ngOnInit(): void {
    void this.loadFeaturedProjects();
  }

  // Loads only featured projects for the home page and tracks loading and error states.
  private async loadFeaturedProjects(): Promise<void> {
    try {
      this.featuredProjects.set(await this.projectService.getFeatured());
    } catch (error: unknown) {
      console.error('Failed to load featured projects from Firestore.', error);
      this.featuredProjectsError.set('Featured projects could not be loaded.');
    } finally {
      this.isLoadingFeaturedProjects.set(false);
    }
  }
}
