import { ButtonLink } from './ui/ButtonLink';

export interface PaginationProps {
    currentPage: number;
    lastPage: number;
    prevUrl: string | null;
    nextUrl: string | null;
}

export function Pagination({ currentPage, lastPage, prevUrl, nextUrl }: Readonly<PaginationProps>) {
    return (
        <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3">
            <ButtonLink href={prevUrl}>Previous</ButtonLink>
            <span className="text-label text-ink-soft">
                Page {currentPage} of {lastPage}
            </span>
            <ButtonLink href={nextUrl}>Next</ButtonLink>
        </nav>
    );
}
