package project.group7.mock.dto.response;

import com.fasterxml.jackson.annotation.JsonProperty;

public record VnpayIpnResponse(@JsonProperty("RspCode") String rspCode,
                               @JsonProperty("Message") String message) {}
