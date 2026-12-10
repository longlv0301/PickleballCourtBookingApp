package project.group7.mock.service.impl;

import lombok.RequiredArgsConstructor;
import org.modelmapper.ModelMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import project.group7.mock.dto.request.CourtTypeRequest;
import project.group7.mock.dto.response.CourtTypeResponse;
import project.group7.mock.entity.CourtType;
import project.group7.mock.repository.CourtTypeRepository;

import java.util.List;

@Service
@RequiredArgsConstructor
public class CourtTypeServiceImpl implements project.group7.mock.service.CourtTypeService {
    private final CourtTypeRepository courtTypeRepository;
    private final ModelMapper modelMapper;

    @Transactional(readOnly = true)
    @Override
    public List<CourtTypeResponse> getAllCourtTypes() {
        return courtTypeRepository.findAll().stream()
                .map(type -> modelMapper.map(type, CourtTypeResponse.class))
                .toList();
    }

    @Transactional(readOnly = true)
    @Override
    public CourtTypeResponse getCourtTypeById(Long id) {
        return modelMapper.map(findOrThrow(id), CourtTypeResponse.class);
    }

    @Transactional
    @Override
    public CourtTypeResponse createCourtType(CourtTypeRequest request) {
        String cleanName = request.getName().trim();
        if (courtTypeRepository.existsByNameIgnoreCase(cleanName)) {
            throw new IllegalArgumentException("Loại sân '" + cleanName + "' đã tồn tại");
        }
        CourtType courtType = modelMapper.map(request, CourtType.class);
        courtType.setName(cleanName);
        return modelMapper.map(courtTypeRepository.save(courtType), CourtTypeResponse.class);
    }

    @Transactional
    @Override
    public CourtTypeResponse updateCourtType(Long id, CourtTypeRequest request) {
        CourtType courtType = findOrThrow(id);
        String cleanName = request.getName().trim();
        if (courtTypeRepository.existsByNameIgnoreCaseAndIdNot(cleanName, id)) {
            throw new IllegalArgumentException("Loại sân '" + cleanName + "' đã tồn tại");
        }
        modelMapper.map(request, courtType);
        courtType.setName(cleanName);
        return modelMapper.map(courtTypeRepository.save(courtType), CourtTypeResponse.class);
    }

    @Transactional
    @Override
    public void deleteCourtType(Long id) {
        courtTypeRepository.delete(findOrThrow(id));
    }

    private CourtType findOrThrow(Long id) {
        return courtTypeRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy loại sân với ID: " + id));
    }
}
