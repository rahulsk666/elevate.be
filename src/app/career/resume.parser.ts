import { BadRequestException, Injectable } from '@nestjs/common';
import { PDFParse } from 'pdf-parse';

export const RESUME_PARSER = 'RESUME_PARSER';

export interface ResumeParser {
  parsePdf(buffer: Buffer): Promise<string>;
}

@Injectable()
export class PdfResumeParser implements ResumeParser {
  async parsePdf(buffer: Buffer): Promise<string> {
    const parser = new PDFParse({ data: new Uint8Array(buffer) });
    try {
      const result = await parser.getText();
      const text = result.text?.trim() ?? '';
      if (!text) {
        throw new BadRequestException(
          'Resume PDF did not contain extractable text',
        );
      }
      return text;
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new BadRequestException('Resume PDF could not be parsed');
    } finally {
      await parser.destroy();
    }
  }
}
