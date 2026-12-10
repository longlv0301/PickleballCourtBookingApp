package project.group7.mock.service;

import org.springframework.transaction.annotation.Transactional;
import project.group7.mock.dto.request.CourtTypeRequest;
import project.group7.mock.dto.response.CourtTypeResponse;

import java.util.List;

public interface CourtTypeService {
    @Transactional(readOnly = true)
    List<CourtTypeResponse> getAllCourtTypes();

    @Transactional(readOnly = true)
    CourtTypeResponse getCourtTypeById(Long id);

    @Transactional
    CourtTypeResponse createCourtType(CourtTypeRequest request);

    @Transactional
    CourtTypeResponse updateCourtType(Long id, CourtTypeRequest request);

    @Transactional
    void deleteCourtType(Long id);
}
