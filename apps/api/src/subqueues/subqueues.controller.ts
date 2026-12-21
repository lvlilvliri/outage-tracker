import { Controller, Get, Param } from '@nestjs/common';
import { SubqueuesService } from './subqueues.service';

@Controller('subqueues')
export class SubqueuesController {
  constructor(private readonly subqueuesService: SubqueuesService) {}

  @Get()
  getSubqueues() {
    return this.subqueuesService.getSubqueues();
  }

  @Get('schedules/:code')
  getScheduleByCode(@Param('code') code: string) {
    return this.subqueuesService.getScheduleByCode(code);
  }
}
