import { Component, ElementRef, OnInit, ViewChild, signal } from '@angular/core';
import { FormControl, FormGroup, ValidatorFn, Validators } from '@angular/forms';
import { AuthService } from '../auth/auth.service';
import { ProjectService } from './project.service';
import type { Project } from './project.model';
import { PROJECT_IMAGES } from './project-images.generated';

// Custom validators reject whitespace-only text, malformed web URLs, and fractional years.
const requiredTextValidator: ValidatorFn = (control) =>
  typeof control.value !== 'string' || control.value.trim().length === 0
    ? { required: true }
    : null;

const httpUrlValidator: ValidatorFn = (control) => {
  const value = control.value;
  if (typeof value !== 'string') {
    return { url: true };
  }

  const trimmedValue = value.trim();
  if (!trimmedValue) {
    return null;
  }

  try {
    const url = new URL(trimmedValue);
    return url.hostname && (url.protocol === 'http:' || url.protocol === 'https:')
      ? null
      : { url: true };
  } catch {
    return { url: true };
  }
};

const integerValidator: ValidatorFn = (control) => {
  if (control.value === null || control.value === '') {
    return null;
  }

  const numericValue =
    typeof control.value === 'number' ? control.value : Number(control.value);

  return Number.isFinite(numericValue) && Number.isInteger(numericValue)
    ? null
    : { integer: true };
};

@Component({
  selector: 'app-projects',
  standalone: false,
  templateUrl: './projects.component.html',
})
export class ProjectsComponent implements OnInit {
  @ViewChild('projectDialog') private projectDialog?: ElementRef<HTMLDialogElement>;

  // Signals keep the UI state and project list in sync with the template.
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
  readonly projectImages = PROJECT_IMAGES;
  readonly projectForm = new FormGroup({
    title: new FormControl('', {
      nonNullable: true,
      validators: [requiredTextValidator, Validators.maxLength(100)],
    }),
    description: new FormControl('', {
      nonNullable: true,
      validators: [requiredTextValidator, Validators.maxLength(500)],
    }),
    category: new FormControl('brand-ui', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    categoryLabel: new FormControl('', {
      nonNullable: true,
      validators: [requiredTextValidator, Validators.maxLength(120)],
    }),
    year: new FormControl(new Date().getFullYear(), {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.min(1900),
        Validators.max(2100),
        integerValidator,
      ],
    }),
    imageUrl: new FormControl('', {
      nonNullable: true,
      validators: [requiredTextValidator],
    }),
    externalUrl: new FormControl('', {
      nonNullable: true,
      validators: [httpUrlValidator],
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

    // The same dialog handles creation and editing; passing a project switches to edit mode.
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

  isImageInAssets(imageUrl: string): boolean {
    return this.projectImages.some((image) => image.path === imageUrl);
  }

  async saveProject(): Promise<void> {
    this.saveError.set('');
    this.saveSuccess.set('');

    // Validate first, then update Firestore and keep the local list in sync.
    if (this.projectForm.invalid) {
      this.projectForm.markAllAsTouched();
      return;
    }

    const rawValues = this.projectForm.getRawValue();
    const values = {
      ...rawValues,
      title: rawValues.title.trim(),
      description: rawValues.description.trim(),
      categoryLabel: rawValues.categoryLabel.trim(),
      imageUrl: rawValues.imageUrl.trim(),
      externalUrl: rawValues.externalUrl.trim(),
    };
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
        // New projects are placed before existing ones; lower sort values appear first.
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

    // Close the dialog first; remove the card only after Firestore confirms deletion.
    this.closeProjectDialog();
    this.saveSuccess.set('');
    this.deleteError.set('');
    this.deletingProjectId.set(project.id);

    try {
      await this.projectService.delete(project.id);
      this.projects.update((projects) => projects.filter((item) => item.id !== project.id));
    } catch (error: unknown) {
      console.error('Failed to delete a Firestore project.', error);
      this.deleteError.set(this.getMutationErrorMessage(error, true));
    } finally {
      this.deletingProjectId.set(null);
    }
  }

  private resetProjectForm(project?: Project): void {
    // Populates the form with project data or defaults for a new project.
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

  private getMutationErrorMessage(error: unknown, isDelete = false): string {
    // Distinguishes Firestore permission errors from other save failures.
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'permission-denied'
    ) {
      return isDelete
        ? 'Firestore rules denied deletion. Publish the updated Firestore rules first.'
        : 'Firestore rules denied this change. Publish the updated Firestore rules first.';
    }

    return isDelete
      ? 'The project could not be deleted. Please try again.'
      : 'The project could not be saved. Please try again.';
  }
}
