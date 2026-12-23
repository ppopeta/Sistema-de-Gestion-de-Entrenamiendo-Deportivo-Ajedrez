import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';

class SaludRespuesta {
  @ApiProperty({ example: 'ok' })
  estado: string;
}

@ApiTags('Salud')
@Controller('salud')
export class SaludController {
  @Get()
  @ApiOperation({ summary: 'Indica si el API está funcionando' })
  @ApiOkResponse({ type: SaludRespuesta })
  consultar(): SaludRespuesta {
    return { estado: 'ok' };
  }
}
