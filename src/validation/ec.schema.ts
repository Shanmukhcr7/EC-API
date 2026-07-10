import { z } from 'zod';

export const ecDownloadSchema = z.object({
  body: z.object({
    district: z.string({ required_error: 'District is required' }).min(1),
    mandal: z.string({ required_error: 'Mandal is required' }).min(1),
    village: z.string({ required_error: 'Village is required' }).min(1),
    surveyNo: z.string({ required_error: 'Survey Number is required' }).min(1),
    khataNo: z.string({ required_error: 'Khata Number is required' }).min(1),
  }),
});

export type EcDownloadRequestParams = z.infer<typeof ecDownloadSchema>['body'];
