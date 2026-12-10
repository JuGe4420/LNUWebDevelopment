import { Component, ElementRef, OnInit, ViewChild, signal } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { AuthService } from '../auth/auth.service';
import { ProjectService } from './project.service';
import { Project } from './project.model';

@Component({
  selector: 'app-projects',
  standalone: false,
  templateUrl: './projects.component.html',
})
export class ProjectsComponent implements OnInit {
  @ViewChild('projectDialog') private projectDialog?: ElementRef<HTMLDialogElement>;

  readonly projects = signal<Project[]>([]);
  readonly projectToDelete = signal<Project | null>(null);
  readonly isLoading = signal(true);
  readonly loadError = signal('');
  readonly saveError = signal('');
  readonly saveSuccess = signal('');
  readonly deleteError = signal('');
  readonly isSavingProject = signal(false);
  readonly editingProjectId = signal<string | null>(null);
  readonly deletingProjectId = signal<string | null>(null);
  readonly categories = [
    { value: 'content', label: 'Content production' },
    { value: '3d', label: '3D assets' },
    { value: 'brand-ui', label: 'Branding and UI design' },
    { value: 'research', label: 'UX research' },
  ];
  readonly projectForm = new FormGroup({
    title: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100)],
    }),
    description: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(500)],
    }),
    category: new FormControl('brand-ui', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    categoryLabel: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(120)],
    }),
    year: new FormControl(new Date().getFullYear(), {
      nonNullable: true,
      validators: [Validators.required, Validators.min(1900), Validators.max(2100)],
    }),
    imageUrl: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    externalUrl: new FormControl('', {
      nonNullable: true,
    }),
    featured: new FormControl(false, {
      nonNullable: true,
    }),
  });

  constructor(
    readonly authService: AuthService,
    private projectService: ProjectService,
  ) {}

  ngOnInit(): void {
    void this.loadProjects();
  }

  openProjectDialog(project?: Project): void {
    const dialog = this.projectDialog?.nativeElement;
    if (!dialog) {
      console.error('Project form dialog is not available.');
      return;
    }

    this.projectToDelete.set(null);
    this.editingProjectId.set(project?.id ?? null);
    this.resetProjectForm(project);
    this.saveError.set('');
    this.saveSuccess.set('');
    dialog.showModal();
  }

  closeProjectDialog(): void {
    this.projectDialog?.nativeElement.close();
    this.projectToDelete.set(null);
  }

  closeProjectDialogFromBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.closeProjectDialog();
    }
  }

  closeProjectDialogOnCancel(event: Event): void {
    event.preventDefault();
    this.closeProjectDialog();
  }

  async saveProject(): Promise<void> {
    this.saveError.set('');
    this.saveSuccess.set('');

    if (this.projectForm.invalid) {
      this.projectForm.markAllAsTouched();
      return;
    }

    const values = this.projectForm.getRawValue();
    if (!this.categories.some((option) => option.value === values.category)) {
      this.saveError.set('Choose a valid project category.');
      return;
    }

    const editingProjectId = this.editingProjectId();
    const existingProject = editingProjectId
      ? this.projects().find((project) => project.id === editingProjectId)
      : undefined;
    if (editingProjectId && !existingProject) {
      this.saveError.set('This project is no longer available. Reload the page and try again.');
      return;
    }

    this.isSavingProject.set(true);

    try {
      if (existingProject) {
        const updatedProject = {
          ...values,
          sortOrder: existingProject.sortOrder,
        };
        await this.projectService.update(existingProject.id, updatedProject);
        this.projects.update((projects) =>
          projects.map((project) =>
            project.id === existingProject.id ? { ...updatedProject, id: existingProject.id } : project,
          ),
        );
        this.saveSuccess.set('Project updated in Firestore.');
      } else {
        const sortOrder = this.projects().reduce(
          (lowestSortOrder, project) => Math.min(lowestSortOrder, project.sortOrder),
          0,
        ) - 1;
        const project = await this.projectService.create({
          ...values,
          sortOrder,
        });

        this.projects.update((projects) =>
          [...projects, project].sort((first, second) => first.sortOrder - second.sortOrder),
        );
        this.saveSuccess.set('Project added to Firestore.');
      }
      this.closeProjectDialog();
    } catch (error: unknown) {
      console.error('Failed to save a Firestore project.', error);
      this.saveError.set(this.getMutationErrorMessage(error));
    } finally {
      this.isSavingProject.set(false);
    }
  }

  openDeleteConfirmation(project: Project): void {
    const dialog = this.projectDialog?.nativeElement;
    if (!dialog) {
      console.error('Project delete confirmation dialog is not available.');
      return;
    }

    this.projectToDelete.set(project);
    this.deleteError.set('');
    dialog.showModal();
  }

  async confirmDeleteProject(): Promise<void> {
    const project = this.projectToDelete();
    if (!project || this.deletingProjectId()) {
      return;
    }

    this.closeProjectDialog();
    this.saveSuccess.set('');
    this.deleteError.set('');
    this.deletingProjectId.set(project.id);

    try {
      await this.projectService.delete(project.id);
      this.projects.update((projects) => projects.filter((item) => item.id !== project.id));
    } catch (error: unknown) {
      console.error('Failed to delete a Firestore project.', error);
      this.deleteError.set(this.getMutationErrorMessage(error));
    } finally {
      this.deletingProjectId.set(null);
    }
  }

  private resetProjectForm(project?: Project): void {
    this.projectForm.reset({
      title: project?.title ?? '',
      description: project?.description ?? '',
      category: project?.category ?? 'brand-ui',
      categoryLabel: project?.categoryLabel ?? '',
      year: project?.year ?? new Date().getFullYear(),
      imageUrl: project?.imageUrl ?? '',
      externalUrl: project?.externalUrl ?? '',
      featured: project?.featured ?? false,
    });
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

  private getMutationErrorMessage(error: unknown): string {
    if (this.getFirebaseErrorCode(error) === 'permission-denied') {
      return 'Firestore rules denied this change. Publish the updated Firestore rules first.';
    }

    return 'The project could not be saved. Please try again.';
  }

  private getFirebaseErrorCode(error: unknown): string | undefined {
    if (typeof error === 'object' && error !== null && 'code' in error) {
      const { code } = error;
      return typeof code === 'string' ? code : undefined;
    }

    return undefined;
  }
}
