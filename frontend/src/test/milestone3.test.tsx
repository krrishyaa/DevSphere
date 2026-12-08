import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { api, downloadFile } from "../lib/api";
import { ReportsPage } from "../features/reports/ReportsPage";

vi.mock("../lib/api", () => ({ api: vi.fn(), downloadFile: vi.fn() }));

const apiMock = vi.mocked(api);
const downloadMock = vi.mocked(downloadFile);

beforeEach(() => {
  apiMock.mockReset();
  downloadMock.mockReset();
});
afterEach(cleanup);

describe("reports and exports", () => {
  it("requires an owned project selection and requests a project report download", async () => {
    apiMock.mockResolvedValue([{ id: "project-1", name: "Compiler" }]);
    downloadMock.mockResolvedValue({ filename: "devsphere-project-project-1-report.md", total: null, truncated: false });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    render(<QueryClientProvider client={queryClient}><MemoryRouter><ReportsPage /></MemoryRouter></QueryClientProvider>);

    const download = await screen.findByRole("button", { name: /download export/i });
    await userEvent.selectOptions(screen.getByLabelText("Dataset"), "project-report");
    expect(download).toBeDisabled();
    await userEvent.selectOptions(screen.getByLabelText("Project (required)"), "project-1");
    expect(download).toBeEnabled();
    await userEvent.click(download);
    await waitFor(() => expect(downloadMock.mock.calls[0]?.[0]).toBe("/exports/projects/project-1/report?format=markdown"));
    expect(await screen.findByRole("status")).toHaveTextContent("devsphere-project-project-1-report.md");
  });
});
